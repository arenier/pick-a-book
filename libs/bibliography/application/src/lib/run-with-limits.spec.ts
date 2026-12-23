import { CatalogUnavailable, type CatalogUnavailableCause } from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RequestSlots } from './request-slots.js';
import {
  DEFAULT_RECONCILIATION_LIMITS,
  RequestLimiter,
  type ReconciliationLimits,
} from './run-with-limits.js';

const limits = {
  maxInFlight: 4,
  requestTimeoutMs: 8000,
  retriesOnUnavailable: 1,
  deadlineMs: 18_000,
} satisfies ReconciliationLimits;

type Answer = Result<string, CatalogUnavailable>;

/**
 * A catalogue whose requests answer after a delay, in the order it was told: it counts the calls
 * it received and how many ran at once.
 */
class TimedRequests {
  calls = 0;
  maxInFlight = 0;
  private inFlight = 0;

  constructor(
    private readonly answers: readonly Answer[],
    private readonly delayMs = 1000,
  ) {}

  readonly request = async (signal: AbortSignal): Promise<Answer> => {
    const answer = this.answers.at(this.calls) ?? this.answers.at(-1) ?? ok('found');
    this.calls += 1;
    this.inFlight += 1;
    this.maxInFlight = Math.max(this.maxInFlight, this.inFlight);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const answered = new Promise<Answer>((resolve) => {
      timer = setTimeout(() => {
        resolve(answer);
      }, this.delayMs);
    });
    const aborted = new Promise<Answer>((resolve) => {
      signal.addEventListener('abort', () => {
        resolve(err(new CatalogUnavailable('unavailable')));
      });
    });
    const result = await Promise.race([answered, aborted]);
    clearTimeout(timer);
    this.inFlight -= 1;
    return result;
  };
}

const failure = (cause: CatalogUnavailableCause): Answer => err(new CatalogUnavailable(cause));

/** A fresh limiter for each spec of the calling `describe`, on fake timers. */
function aLimiter(): () => RequestLimiter {
  let limiter: RequestLimiter | undefined;
  beforeEach(() => {
    vi.useFakeTimers();
    limiter = new RequestLimiter(limits, new RequestSlots(limits.maxInFlight));
  });
  afterEach(() => {
    limiter?.close();
    vi.useRealTimers();
  });
  return () => {
    if (limiter === undefined) {
      throw new Error('The limiter exists inside a spec only');
    }
    return limiter;
  };
}

describe('RequestLimiter, one request', () => {
  const limiter = aLimiter();

  it('hands back what the catalogue answered', async () => {
    const requests = new TimedRequests([ok('La peste')]);

    const outcome = limiter().run(requests.request);
    await vi.runAllTimersAsync();

    await expect(outcome).resolves.toStrictEqual({ kind: 'ok', value: 'La peste' });
  });
});

describe('RequestLimiter, one more try', () => {
  const limiter = aLimiter();

  it('tries once more a catalogue that did not answer', async () => {
    const requests = new TimedRequests([failure('unavailable'), ok('La peste')]);

    const outcome = limiter().run(requests.request);
    await vi.runAllTimersAsync();

    await expect(outcome).resolves.toStrictEqual({ kind: 'ok', value: 'La peste' });
    expect(requests.calls).toBe(2);
  });

  it('gives up after the one more try', async () => {
    const requests = new TimedRequests([failure('unavailable')]);

    const outcome = limiter().run(requests.request);
    await vi.runAllTimersAsync();

    await expect(outcome).resolves.toStrictEqual({ kind: 'failed', cause: 'unavailable' });
    expect(requests.calls).toBe(2);
  });

  it('never tries again an answer that did not prove itself', async () => {
    const requests = new TimedRequests([failure('invalid_response'), ok('La peste')]);

    const outcome = limiter().run(requests.request);
    await vi.runAllTimersAsync();

    await expect(outcome).resolves.toStrictEqual({ kind: 'failed', cause: 'invalid_response' });
    expect(requests.calls).toBe(1);
  });

  it('times out a request still running after 8 s, and aborts it', async () => {
    const requests = new TimedRequests([ok('La peste')], 9000);

    const outcome = limiter().run(requests.request);
    await vi.advanceTimersByTimeAsync(8000);

    await expect(outcome).resolves.toStrictEqual({ kind: 'timed_out' });
    expect(requests.calls).toBe(1);
  });
});

describe('RequestLimiter, requests at once', () => {
  const limiter = aLimiter();

  it('runs four requests at once at most', async () => {
    const requests = new TimedRequests([ok('found')]);

    const outcomes = Promise.all(
      Array.from({ length: 10 }, async () => limiter().run(requests.request)),
    );
    await vi.runAllTimersAsync();

    await expect(outcomes).resolves.toHaveLength(10);
    expect(requests.maxInFlight).toBe(4);
  });
});

describe('RequestLimiter, the deadline', () => {
  const limiter = aLimiter();

  it('launches nothing once the 18 s are spent', async () => {
    const requests = new TimedRequests([ok('found')], 7000);

    const outcomes = Promise.all(
      Array.from({ length: 16 }, async () => limiter().run(requests.request)),
    );
    await vi.runAllTimersAsync();

    // Three rounds of four fit in 18 s at 7 s each: 0–7, 7–14, then 14 cut at 18.
    const kinds = (await outcomes).map((outcome) => outcome.kind);
    expect({
      calls: requests.calls,
      ok: kinds.filter((kind) => kind === 'ok').length,
    }).toStrictEqual({ calls: 12, ok: 8 });
  });

  it('launches no request asked after the deadline', async () => {
    const requests = new TimedRequests([ok('found')]);
    await vi.advanceTimersByTimeAsync(18_000);

    const outcome = limiter().run(requests.request);

    await expect(outcome).resolves.toStrictEqual({ kind: 'timed_out' });
    expect(requests.calls).toBe(0);
  });

  it('cuts a request still running at the deadline', async () => {
    const requests = new TimedRequests([ok('found')], 7000);
    await vi.advanceTimersByTimeAsync(15_000);

    const outcome = limiter().run(requests.request);
    await vi.advanceTimersByTimeAsync(3000);

    await expect(outcome).resolves.toStrictEqual({ kind: 'timed_out' });
  });

  it('cuts the one more try at the deadline', async () => {
    const requests = new TimedRequests([failure('unavailable')], 1000);
    await vi.advanceTimersByTimeAsync(16_500);

    const outcome = limiter().run(requests.request);
    await vi.runAllTimersAsync();

    await expect(outcome).resolves.toStrictEqual({ kind: 'timed_out' });
    expect(requests.calls).toBe(2);
  });
});

describe('RequestLimiter, once closed', () => {
  const limiter = aLimiter();

  // A run that failed leaves its other cascades behind: they must not go on asking the BnF.
  it('cuts what runs, wakes what waits, and launches nothing more', async () => {
    const requests = new TimedRequests([ok('found')]);
    const outcomes = Promise.all(
      Array.from({ length: 6 }, async () => limiter().run(requests.request)),
    );

    await vi.advanceTimersByTimeAsync(500);

    limiter().close();

    const kinds = (await outcomes).map((outcome) => outcome.kind);
    const late = await limiter().run(requests.request);
    expect(new Set([...kinds, late.kind])).toStrictEqual(new Set(['timed_out']));
    expect(requests.calls).toBe(4);
  });
});

describe('RequestLimiter, once closed with other reconciliations on the same slots', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // The slots outlive the run: one it kept would slow every later reconciliation of the instance.
  it('gives back every slot, those its waiting requests would have had included', async () => {
    const slots = new RequestSlots(4);
    const failed = new RequestLimiter(limits, slots);
    const abandoned = new TimedRequests([ok('found')]);
    const cut = Promise.all(Array.from({ length: 6 }, async () => failed.run(abandoned.request)));
    await vi.advanceTimersByTimeAsync(500);
    failed.close();
    await cut;

    const next = new RequestLimiter(limits, slots);
    const requests = new TimedRequests([ok('found')]);
    const outcomes = Promise.all(Array.from({ length: 4 }, async () => next.run(requests.request)));
    await vi.advanceTimersByTimeAsync(1000);
    next.close();

    const kinds = (await outcomes).map((outcome) => outcome.kind);
    expect(kinds).toStrictEqual(['ok', 'ok', 'ok', 'ok']);
    expect(requests.maxInFlight).toBe(4);
  });
});

describe('DEFAULT_RECONCILIATION_LIMITS', () => {
  it('holds the values research.md §7 measured, within the 20 s of SC-003', () => {
    expect(DEFAULT_RECONCILIATION_LIMITS).toStrictEqual({
      maxInFlight: 4,
      requestTimeoutMs: 8000,
      retriesOnUnavailable: 1,
      deadlineMs: 18_000,
    });
  });
});
