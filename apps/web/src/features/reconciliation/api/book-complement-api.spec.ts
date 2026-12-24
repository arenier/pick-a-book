import { describe, expect, it, vi } from 'vitest';

import { readBookComplement } from './book-complement-api';

const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';
const COMPLEMENT = {
  summary: 'Un résumé inventé.',
  coverUrl: 'https://books.example/cover.jpg',
  link: 'https://books.example/volume',
  language: 'fr',
};

/** What `readBookComplement` answers to `response`. */
const answerTo = async (response: Response) =>
  readBookComplement(anId, 1, { baseUrl: 'http://api.test', fetch: async () => response });

describe('readBookComplement', () => {
  it('asks the complement of one book, and waits eight seconds at most', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(COMPLEMENT));
    const timeout = vi.fn<(ms: number) => AbortSignal>(() => new AbortController().signal);

    const complement = await readBookComplement(anId, 1, {
      baseUrl: 'http://api.test',
      fetch,
      timeout,
    });

    expect(fetch.mock.calls.map(([url, init]) => [url, init?.method])).toStrictEqual([
      [`http://api.test/shelf-photos/${anId}/books/1/complement`, 'GET'],
    ]);
    expect(timeout.mock.calls).toStrictEqual([[8000]]);
    expect(complement).toStrictEqual(COMPLEMENT);
  });

  it('keeps only the fields of the contract, and goes without a cover nor a language', async () => {
    const { coverUrl: _cover, language: _language, ...bare } = COMPLEMENT;

    await expect(answerTo(Response.json({ ...bare, rating: 5 }))).resolves.toStrictEqual(bare);
  });

  // FR-015: whatever the reason, the card shows no block and no error.
  it.each([
    ['nothing to add', new Response(null, { status: 204 })],
    ['a failure', Response.json({}, { status: 500 })],
    ['no summary', Response.json({ link: COMPLEMENT.link })],
    ['a blank summary', Response.json({ ...COMPLEMENT, summary: ' ' })],
    ['a link that is not https', Response.json({ ...COMPLEMENT, link: 'javascript:alert(1)' })],
    ['a language that is not a tag', Response.json({ ...COMPLEMENT, language: 'le français' })],
    ['a cover that is not https', Response.json({ ...COMPLEMENT, coverUrl: 'http://x.test/a' })],
  ])('has none for %s', async (_case, response) => {
    await expect(answerTo(response)).resolves.toBeUndefined();
  });

  it('has none when nothing came back', async () => {
    const complement = await readBookComplement(anId, 1, {
      fetch: async () => {
        throw new TypeError('Failed to fetch');
      },
    });

    expect(complement).toBeUndefined();
  });
});
