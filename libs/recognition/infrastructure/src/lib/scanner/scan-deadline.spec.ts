import { ShelfPhoto, type ShelfScanFailed } from '@pick-a-book/recognition-domain';
import { unwrap, type Result } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { GeminiShelfScannerAdapter } from './gemini-shelf-scanner.adapter.js';
import { QwenShelfScannerAdapter } from './qwen-shelf-scanner.adapter.js';

const photo = unwrap(ShelfPhoto.of(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'));

/** The failure a scan answered — `undefined` when it succeeded, which no test below expects. */
const failureOf = <T>(result: Result<T, ShelfScanFailed>) => (result.ok ? undefined : result.error);

const timedOut = () => new DOMException('The operation timed out.', 'TimeoutError');

/** Never answers: rejects as `fetch` does once the signal of the request fires. */
const silent: typeof fetch = async (_url, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      reject(timedOut());
    });
  });

/** Answers its status line, then holds the body back until the signal of the request fires. */
const stalled =
  (status: number): typeof fetch =>
  async (_url, init) =>
    new Response(
      new ReadableStream({
        start(controller) {
          init?.signal?.addEventListener('abort', () => {
            controller.error(timedOut());
          });
        },
      }),
      { status },
    );

const configuration = { apiKey: 'test-key', timeoutMs: 1 };

const gemini = (transport: typeof fetch) => new GeminiShelfScannerAdapter(configuration, transport);
const qwen = (transport: typeof fetch) => new QwenShelfScannerAdapter(configuration, transport);

// Every external call has a deadline (`performance.md`): past the lease of its attempt, a scan
// still awaited would let a second one start beside it.
describe('a VLM adapter, facing a provider that never answers', () => {
  it.each([
    ['Gemini', 'holds the request', gemini(silent)],
    ['Gemini', 'holds the body back', gemini(stalled(200))],
    ['Gemini', 'holds the body of an error back', gemini(stalled(503))],
    ['Qwen', 'holds the request', qwen(silent)],
    ['Qwen', 'holds the body back', qwen(stalled(200))],
    ['Qwen', 'holds the body of an error back', qwen(stalled(503))],
  ])('gives up on %s when it %s', async (_provider, _how, adapter) => {
    expect(failureOf(await adapter.scan(photo))?.kind).toBe('shelf-scan-failed');
  });

  it.each([
    ['Gemini', gemini(silent)],
    ['Gemini', gemini(stalled(200))],
    ['Qwen', qwen(silent)],
    ['Qwen', qwen(stalled(200))],
  ])('says %s took too long, rather than that it answered wrong', async (provider, adapter) => {
    expect(failureOf(await adapter.scan(photo))?.message).toContain(
      `${provider} did not answer within 1 ms`,
    );
  });
});

/** A clock that gives up at once, and records the wait it was asked for. */
function anImpatientClock() {
  const waits: number[] = [];
  const timeout = (ms: number) => {
    waits.push(ms);
    return AbortSignal.timeout(1);
  };

  return { waits, timeout };
}

// Under the 2 min the web waits, and the 5 min lease of an attempt.
describe('a VLM adapter, configured with no deadline of its own', () => {
  it('gives Gemini 90 s', async () => {
    const clock = anImpatientClock();

    await new GeminiShelfScannerAdapter({ apiKey: 'k' }, silent, clock.timeout).scan(photo);

    expect(clock.waits).toStrictEqual([90_000]);
  });

  it('gives Qwen 90 s', async () => {
    const clock = anImpatientClock();

    await new QwenShelfScannerAdapter({ apiKey: 'k' }, silent, clock.timeout).scan(photo);

    expect(clock.waits).toStrictEqual([90_000]);
  });
});
