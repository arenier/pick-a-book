import type { CatalogUnavailable, CatalogUnavailableCause } from '@pick-a-book/bibliography-domain';
import type { Result } from '@pick-a-book/shared-result';

/** The budget of one reconciliation (specs/003-bibliographic-reconciliation/research.md §7). */
export interface ReconciliationLimits {
  /** Requests to the catalogue at once, cascade and authorities together. */
  readonly maxInFlight: number;
  /** How long one request may run before it is aborted. */
  readonly requestTimeoutMs: number;
  /** More tries for a request the catalogue did not answer; never for an invalid answer. */
  readonly retriesOnUnavailable: number;
  /** Past it, nothing is launched and what still runs is aborted (SC-003: 30 books in 20 s). */
  readonly deadlineMs: number;
}

/** The values of research.md §7: polite to a public service, within SC-003. */
export const DEFAULT_RECONCILIATION_LIMITS = {
  maxInFlight: 4,
  requestTimeoutMs: 8000,
  retriesOnUnavailable: 1,
  deadlineMs: 18_000,
} as const satisfies ReconciliationLimits;

/** What became of one request run within the limits. */
export type LimitedOutcome<T> =
  | { readonly kind: 'ok'; readonly value: T }
  | { readonly kind: 'failed'; readonly cause: CatalogUnavailableCause }
  | { readonly kind: 'timed_out' };

/** One request to the catalogue, which must give up when `signal` aborts. */
export type CatalogRequest<T> = (signal: AbortSignal) => Promise<Result<T, CatalogUnavailable>>;

/**
 * Runs the catalogue requests of one reconciliation within its limits: a bounded number at once,
 * each with its timeout, one more try for a catalogue that did not answer, and a deadline for the
 * whole. Its deadline starts with it: one limiter per reconciliation, closed once it is done.
 *
 * It reads no clock: the timers are the only measure of time, which the specs fake.
 */
export class RequestLimiter {
  private isClosed = false;
  private inFlight = 0;
  private waiting: ((granted: boolean) => void)[] = [];
  private readonly deadline = new AbortController();
  private readonly deadlineTimer: ReturnType<typeof setTimeout>;

  constructor(private readonly limits: ReconciliationLimits) {
    this.deadlineTimer = setTimeout(() => {
      this.stop();
    }, limits.deadlineMs);
  }

  /** Whether the deadline has passed: nothing more is launched. */
  get expired(): boolean {
    return this.deadline.signal.aborted;
  }

  async run<T>(request: CatalogRequest<T>): Promise<LimitedOutcome<T>> {
    return this.tryRequest(request, this.limits.retriesOnUnavailable);
  }

  /** Whether the reconciliation is over: what a request left behind finds matters to nobody. */
  get closed(): boolean {
    return this.isClosed;
  }

  /**
   * Ends with the reconciliation, failed or not: no timer outlives it, and the requests a failure
   * left behind are cut as the deadline would cut them.
   */
  close(): void {
    this.isClosed = true;
    clearTimeout(this.deadlineTimer);
    this.stop();
  }

  private stop(): void {
    this.deadline.abort();
    const refused = this.waiting;
    this.waiting = [];
    for (const wake of refused) {
      wake(false);
    }
  }

  private async tryRequest<T>(
    request: CatalogRequest<T>,
    retriesLeft: number,
  ): Promise<LimitedOutcome<T>> {
    const outcome = await this.runOnce(request);
    if (
      outcome.kind === 'failed' &&
      outcome.cause === 'unavailable' &&
      retriesLeft > 0 &&
      !this.expired
    ) {
      return this.tryRequest(request, retriesLeft - 1);
    }
    return outcome;
  }

  private async runOnce<T>(request: CatalogRequest<T>): Promise<LimitedOutcome<T>> {
    if (!(await this.acquire())) {
      return { kind: 'timed_out' };
    }
    const timeout = new AbortController();
    const timer = setTimeout(() => {
      timeout.abort();
    }, this.limits.requestTimeoutMs);
    const signal = AbortSignal.any([timeout.signal, this.deadline.signal]);

    // The slot is released when the request settles, not when it is cut: a request that does
    // not honour its signal still counts against the requests at once.
    const settled = request(signal).finally(() => {
      clearTimeout(timer);
      this.release();
    });
    // Cut, a request may still reject later: nobody waits for it any more.
    settled.catch(() => null);
    const aborted = new Promise<'aborted'>((resolve) => {
      signal.addEventListener('abort', () => {
        resolve('aborted');
      });
    });

    const result = await Promise.race([settled, aborted]);
    if (result === 'aborted' || signal.aborted) {
      return { kind: 'timed_out' };
    }
    return result.ok
      ? { kind: 'ok', value: result.value }
      : { kind: 'failed', cause: result.error.cause };
  }

  /** A slot for one request, or `false` once the deadline has passed. */
  private async acquire(): Promise<boolean> {
    if (this.expired) {
      return false;
    }
    if (this.inFlight < this.limits.maxInFlight) {
      this.inFlight += 1;
      return true;
    }
    return new Promise<boolean>((resolve) => {
      this.waiting.push(resolve);
    });
  }

  /** Hands the slot to the next request waiting, or frees it. */
  private release(): void {
    const next = this.waiting.shift();
    if (next === undefined) {
      this.inFlight -= 1;
    } else {
      next(true);
    }
  }
}
