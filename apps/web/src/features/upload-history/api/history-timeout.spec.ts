import { describe, expect, it } from 'vitest';

import { getShelfScan, listShelfScans, rescanShelfScan } from './history-api';

const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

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

const from = (server: typeof fetch) => ({
  baseUrl: 'http://api.test',
  fetch: server,
  timeoutMs: 1,
});

// Every wait has an exit (`loading-states.md`): a server that holds a request is given up on.
describe('the history API, facing a server that never answers', () => {
  it.each([
    ['holds the request', silent],
    ['holds the body back', stalled],
  ])('says the history could not be reached when it %s', async (_name, server) => {
    await expect(listShelfScans({}, from(server))).resolves.toStrictEqual({
      status: 'error',
      failure: 'offline',
    });
  });

  it('says an upload could not be reached', async () => {
    await expect(getShelfScan(anId, from(silent))).resolves.toStrictEqual({
      status: 'error',
      failure: 'offline',
    });
  });

  // The analysis may still end on the server: it is overdue, not out of reach.
  it.each([
    ['holds the request', silent],
    ['holds the body back', stalled],
  ])('says an analysis run again is overdue when it %s', async (_name, server) => {
    await expect(rescanShelfScan(anId, from(server))).resolves.toStrictEqual({
      status: 'error',
      failure: 'overdue',
    });
  });
});
