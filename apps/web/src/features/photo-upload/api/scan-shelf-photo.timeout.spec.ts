import { describe, expect, it } from 'vitest';

import { submitShelfPhoto } from './scan-shelf-photo';

const aPhoto = () =>
  new File([new Uint8Array([0xff, 0xd8, 0xff])], 'IMG_0001.jpg', { type: 'image/jpeg' });

const stored = async () =>
  Response.json({ id: '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b' }, { status: 201 });

/** Rejects the way `fetch` does once the signal of a request fires, and never answers otherwise. */
const untilAborted = async (signal: AbortSignal | null | undefined) =>
  new Promise<never>((_resolve, reject) => {
    signal?.addEventListener('abort', () => {
      reject(new DOMException('The operation timed out.', 'TimeoutError'));
    });
  });

const silent: typeof fetch = async (_url, init) => untilAborted(init?.signal);

/** Answers its status line, then holds the body back. */
const stalled: typeof fetch = async (_url, init) => {
  const response = new Response(null, { status: 200 });
  response.json = async () => untilAborted(init?.signal);
  return response;
};

/** The first request is answered by `store`, the second by `scan`. */
function aServer(store: typeof fetch, scan: typeof fetch): typeof fetch {
  let asked = 0;
  return async (url, init) => {
    asked += 1;
    return asked === 1 ? store(url, init) : scan(url, init);
  };
}

/** A clock that gives up at once, and records the wait each request asked for. */
function anImpatientClock() {
  const waits: number[] = [];
  const timeout = (ms: number) => {
    waits.push(ms);
    return AbortSignal.timeout(1);
  };

  return { waits, timeout };
}

const submitTo = async (server: typeof fetch, clock = anImpatientClock()) =>
  submitShelfPhoto(aPhoto(), {
    baseUrl: 'http://api.test',
    fetch: server,
    timeout: clock.timeout,
  });

// Every wait has an exit (`loading-states.md`): a server that holds a request is given up on.
describe('submitShelfPhoto, to a server that never answers', () => {
  it.each([
    ['holds the request', silent],
    ['holds the body back', stalled],
  ])('says it could not be reached when the upload %s', async (_name, store) => {
    await expect(submitTo(aServer(store, silent))).resolves.toStrictEqual({
      status: 'error',
      failure: 'offline',
    });
  });

  // The photo is kept and its analysis may still end: « try again » would pay for a second one.
  it.each([
    ['holds the request', silent],
    ['holds the body back', stalled],
  ])('says the analysis is overdue when the scan %s', async (_name, scan) => {
    await expect(submitTo(aServer(stored, scan))).resolves.toStrictEqual({
      status: 'error',
      failure: 'overdue',
    });
  });

  // FR-004: 3 min for the upload, 2 min for its analysis.
  it('waits longer for the upload than for the analysis', async () => {
    const clock = anImpatientClock();

    await submitTo(aServer(stored, silent), clock);

    expect(clock.waits).toStrictEqual([180_000, 120_000]);
  });
});
