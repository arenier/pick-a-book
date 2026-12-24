import { readFile } from 'node:fs/promises';

import { CatalogRecord } from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it, vi } from 'vitest';

import { GoogleBooksComplementAdapter } from './google-books-complement.adapter.js';

const never = new AbortController().signal;

const aRecord = (fields: { volume?: number } = {}) =>
  unwrap(
    CatalogRecord.of({
      id: 'ark:/12148/cbtest',
      title: 'Les jardins de sel',
      authors: [
        { name: 'Martin, Paul', role: 'secondary' },
        { name: 'Varenne, Odile (1931-2004)', role: 'main' },
      ],
      context: fields,
      raw: '<record/>',
      format: 'unimarc',
    }),
  );

const fixture = async (name: string) =>
  readFile(new URL(`fixtures/${name}.json`, import.meta.url), 'utf8');

/** Google Books, answering `response` to any request. */
function answering(response: () => Promise<Response>) {
  const transport = vi.fn<typeof globalThis.fetch>(async () => response());
  return { transport, adapter: new GoogleBooksComplementAdapter('a-secret-key', transport) };
}

/** What a search found, or why it failed. */
async function outcomeOf(adapter: GoogleBooksComplementAdapter) {
  const found = await adapter.find(aRecord(), never); // oxlint-disable-line unicorn/no-array-callback-reference -- a port's `find`, not an array's
  return found.ok ? found.value : found.error.cause;
}

describe('GoogleBooksComplementAdapter, the request it sends', () => {
  const asked = async (record = aRecord()) => {
    const { adapter, transport } = answering(async () => new Response('{}'));
    await adapter.find(record, never); // oxlint-disable-line unicorn/no-array-callback-reference -- a port's `find`, not an array's
    const { url, headers } = new Request(...transport.mock.calls[0]);
    return { url: new URL(url), headers };
  };

  it('searches the title and the first main author as free text, twenty volumes at most', async () => {
    const { url } = await asked();

    expect(url.origin + url.pathname).toBe('https://www.googleapis.com/books/v1/volumes');
    expect(Object.fromEntries(url.searchParams)).toStrictEqual({
      q: 'Les jardins de sel Varenne, Odile',
      maxResults: '20',
      printType: 'books',
      fields:
        'items/volumeInfo(title,subtitle,authors,description,language,imageLinks/thumbnail,infoLink)',
    });
  });

  it('names the volume of a series', async () => {
    const { url } = await asked(aRecord({ volume: 3 }));

    expect(url.searchParams.get('q')).toBe('Les jardins de sel 3 Varenne, Odile');
  });

  // A URL ends up in access logs (sensitive-data.md).
  it('sends the key in a header, never in the address', async () => {
    const { url, headers } = await asked();

    expect(headers.get('X-Goog-Api-Key')).toBe('a-secret-key');
    expect(url.href).not.toContain('a-secret-key');
  });
});

describe('GoogleBooksComplementAdapter, a search the caller gives up', () => {
  it('cuts the request', async () => {
    const deadline = new AbortController();
    const adapter = new GoogleBooksComplementAdapter(
      'a-secret-key',
      async (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        }),
    );

    const searching = adapter.find(aRecord(), deadline.signal); // oxlint-disable-line unicorn/no-array-callback-reference -- a port's `find`, not an array's
    deadline.abort();

    await expect(searching).resolves.toMatchObject({ error: { cause: 'unavailable' } });
  });
});

describe('GoogleBooksComplementAdapter, what it reads', () => {
  it('reads the volumes, their summary in plain text and their addresses in https', async () => {
    const { adapter } = answering(async () => new Response(await fixture('volumes')));

    await expect(outcomeOf(adapter)).resolves.toStrictEqual([
      {
        title: 'Les jardins de sel',
        subtitle: 'roman',
        authors: ['Odile Varenne'],
        summary:
          "Sur l'île, Marthe compte les marées.\nUn soir, la mer & le vent se taisent\u00A0: 3 < 5.\n\nElle part.",
        coverUrl: 'https://books.example/cover?id=1&zoom=1',
        link: 'https://books.example/volume?id=1',
        language: 'fr',
      },
      { title: 'Les jardins de sel', authors: [] },
    ]);
  });

  it('finds nothing in a search with no result', async () => {
    const { adapter } = answering(async () => new Response(await fixture('no-volumes')));

    await expect(outcomeOf(adapter)).resolves.toStrictEqual([]);
  });

  it.each([
    [
      'the network fails, or the caller gives up',
      async () => {
        throw new TypeError('fetch failed');
      },
      'unavailable',
    ],
    ['Google is down', async () => new Response('', { status: 503 }), 'unavailable'],
    ['the quota is spent', async () => new Response('', { status: 429 }), 'quota'],
    ['the key is refused', async () => new Response('', { status: 403 }), 'refused'],
    ['the answer is not JSON', async () => new Response('<html>'), 'invalid_response'],
    [
      'the answer is off the contract',
      async () => Response.json({ items: [{ volumeInfo: { title: 12 } }] }),
      'invalid_response',
    ],
  ] as const)('fails when %s', async (_case, response, cause) => {
    await expect(outcomeOf(answering(response).adapter)).resolves.toBe(cause);
  });
});
