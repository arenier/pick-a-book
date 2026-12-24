import { describe, expect, it, vi } from 'vitest';

import { FULL_DETAILS } from '../testing/book-details';
import { readBookDetails } from './book-details-api';

const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

/** What `readBookDetails` answers to `response`. */
const answerTo = async (response: Response) =>
  readBookDetails(anId, 2, { baseUrl: 'http://api.test', fetch: async () => response });

describe('readBookDetails', () => {
  it('asks the details of one book of the scan, and waits ten seconds at most', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(FULL_DETAILS));
    const timeout = vi.fn<(ms: number) => AbortSignal>(() => new AbortController().signal);

    const answer = await readBookDetails(anId, 2, { baseUrl: 'http://api.test', fetch, timeout });

    expect(fetch.mock.calls.map(([url, init]) => [url, init?.method])).toStrictEqual([
      [`http://api.test/shelf-photos/${anId}/books/2/details`, 'GET'],
    ]);
    expect(timeout.mock.calls).toStrictEqual([[10_000]]);
    expect(answer).toStrictEqual({ status: 'answered', details: FULL_DETAILS });
  });

  it('answers offline when nothing came back', async () => {
    const answer = await readBookDetails(anId, 2, {
      fetch: async () => {
        throw new TypeError('Failed to fetch');
      },
    });

    expect(answer).toStrictEqual({ status: 'error', failure: 'offline' });
  });

  it('answers rate_limited to the limit by source', async () => {
    const answer = await answerTo(Response.json({ code: 'TOO_MANY_REQUESTS' }, { status: 429 }));

    expect(answer).toStrictEqual({ status: 'error', failure: 'rate_limited' });
  });

  it.each([
    ['a 409', Response.json({ code: 'BOOK_NOT_CONFIRMED' }, { status: 409 })],
    ['a body off the contract', Response.json({ ...FULL_DETAILS, genre: '823' })],
    ['a body that is not JSON', new Response('<html>')],
  ])('answers unexpected to %s', async (_case, response) => {
    await expect(answerTo(response)).resolves.toStrictEqual({
      status: 'error',
      failure: 'unexpected',
    });
  });
});
