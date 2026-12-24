import {
  CatalogQuery,
  CatalogRecordId,
  type CatalogFormat,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { recorded, RECORDINGS, RecordedBnf } from '../testing/bnf-recordings.js';
import { causeOf } from '../testing/causes.js';
import { BnfSruCatalogAdapter } from './bnf-sru-catalog.adapter.js';

const never = new AbortController().signal;

const EMPTY_PAGE =
  '<searchRetrieveResponse><numberOfRecords>0</numberOfRecords><records/></searchRetrieveResponse>';

const aQuery = (fields: { title?: string; author?: string }, format: CatalogFormat = 'full') =>
  unwrap(CatalogQuery.of({ ...fields, maxRecords: format === 'full' ? 20 : 100, format }));

/** What a search answered: the ARKs found, or the cause of the failure. */
async function outcomeOf(catalog: BnfSruCatalogAdapter, query: CatalogQuery) {
  const result = await catalog.search(query, never);
  return result.ok ? result.value.records.map((record) => record.id.value) : result.error.cause;
}

/** What a request told the catalogue of itself: its User-Agent and its abort signal. */
const userAgentAndSignal = ({ init }: { init: RequestInit | undefined }) => [
  new Headers(init?.headers).get('User-Agent'),
  init?.signal,
];

const answering = (response: () => Promise<Response>) =>
  new BnfSruCatalogAdapter(async () => response());

describe('BnfSruCatalogAdapter, the query it sends (research.md §6)', () => {
  it('is named bnf', () => {
    expect(new BnfSruCatalogAdapter().name.value).toBe('bnf');
  });

  it('asks a title and an author, printed books only, 20 UNIMARC records', async () => {
    const bnf = new RecordedBnf();

    await new BnfSruCatalogAdapter(bnf.fetch).search(
      aQuery({ title: '17 lunes', author: 'Kami Garcia' }),
      never,
    );

    expect(bnf.requests.map((request) => request.url)).toStrictEqual([RECORDINGS['lunes-17']]);
  });

  it('asks the author alone in Dublin Core, 100 records', async () => {
    const bnf = new RecordedBnf();

    await new BnfSruCatalogAdapter(bnf.fetch).search(
      aQuery({ author: 'Antoine de Saint-Exupéry' }, 'light'),
      never,
    );

    expect(bnf.requests.map((request) => request.url)).toStrictEqual([
      RECORDINGS['misspelt-author-only'],
    ]);
  });

  it('leaves the initials out of the author, which the catalogue indexes by full first names', async () => {
    const bnf = new RecordedBnf();

    await new BnfSruCatalogAdapter(bnf.fetch).search(
      aQuery({ title: "L'Œil du loup", author: 'D. Pennac' }),
      never,
    );

    expect(bnf.requests.map((request) => request.url)).toStrictEqual([
      RECORDINGS['pennac-ferrandez'],
    ]);
  });
});

describe('BnfSruCatalogAdapter, an author read with initials', () => {
  const queriesFor = async (fields: { title?: string; author?: string }) => {
    const bnf = new RecordedBnf();
    const answer = await new BnfSruCatalogAdapter(bnf.fetch).search(aQuery(fields), never);
    return {
      asked: bnf.requests.map((request) => new URL(request.url).searchParams.get('query')),
      answer,
    };
  };

  it.each([
    ['J.-P. Sartre', 'Sartre'],
    ['J-P Sartre', 'Sartre'],
    ['J.K. Rowling', 'Rowling'],
    ['J. K. Rowling', 'Rowling'],
    ['J.R.R Tolkien', 'Tolkien'],
    ['A.Camus', 'Camus'],
    ['Jean-Paul Sartre', 'Jean-Paul Sartre'],
    ["J. d'Ormesson", "d'Ormesson"],
  ])('asks « %s » as « %s »', async (author, asked) => {
    const { asked: queries } = await queriesFor({ author });

    expect(queries).toStrictEqual([`bib.author all "${asked}" and bib.doctype any "a"`]);
  });

  it('finds nothing for initials alone, without asking the whole catalogue', async () => {
    await expect(queriesFor({ author: 'J.-P.' })).resolves.toStrictEqual({
      asked: [],
      answer: { ok: true, value: { records: [] } },
    });
  });

  it('asks the title alone when the author is only initials', async () => {
    const { asked } = await queriesFor({ title: 'La Nausée', author: 'J.' });

    expect(asked).toStrictEqual(['bib.title all "La Nausée" and bib.doctype any "a"']);
  });
});

describe('BnfSruCatalogAdapter, how it identifies itself', () => {
  it('names the project in its User-Agent, and hands the caller’s signal to fetch', async () => {
    const bnf = new RecordedBnf();
    const signal = new AbortController().signal;

    await new BnfSruCatalogAdapter(bnf.fetch).search(aQuery({ title: '18 lunes' }), signal);

    expect(bnf.requests.map((request) => userAgentAndSignal(request))).toStrictEqual([
      ['pick-a-book (open source)', signal],
    ]);
  });

  it('escapes a quotation mark in a term', async () => {
    const bnf = new RecordedBnf();

    await new BnfSruCatalogAdapter(bnf.fetch).search(aQuery({ title: 'Le "grand" livre' }), never);

    expect(
      bnf.requests.map((request) => new URL(request.url).searchParams.get('query')),
    ).toStrictEqual(['bib.title all "Le \\"grand\\" livre" and bib.doctype any "a"']);
  });
});

describe('BnfSruCatalogAdapter, what it answers', () => {
  it('answers the records the catalogue found', async () => {
    const catalog = new BnfSruCatalogAdapter(new RecordedBnf().fetch);

    await expect(
      outcomeOf(catalog, aQuery({ title: '18 lunes', author: 'Kami Garcia' })),
    ).resolves.toStrictEqual([
      'ark:/12148/cb43662689w',
      'ark:/12148/cb42540662n',
      'ark:/12148/cb43859491q',
      'ark:/12148/cb43695666k',
    ]);
  });

  it.each([
    [
      'a network failure',
      async () => {
        throw new TypeError('fetch failed');
      },
      'unavailable',
    ],
    ['a server error', async () => new Response('', { status: 503 }), 'unavailable'],
    [
      'a refusal for too many requests',
      async () => new Response('', { status: 429 }),
      'unavailable',
    ],
    [
      'a request refused as malformed, whatever its body',
      async () => new Response(EMPTY_PAGE, { status: 400 }),
      'invalid_response',
    ],
    ['an answer off the SRU contract', async () => new Response('<html/>'), 'invalid_response'],
  ] as const)('fails on %s', async (_case, response, cause) => {
    await expect(outcomeOf(answering(response), aQuery({ title: 'La Peste' }))).resolves.toBe(
      cause,
    );
  });
});

describe('BnfSruCatalogAdapter, a request the caller gives up', () => {
  it('fails as unavailable when the caller aborts the request', async () => {
    const controller = new AbortController();
    const catalog = new BnfSruCatalogAdapter(
      async (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        }),
    );

    const searching = catalog.search(aQuery({ title: 'La Peste' }), controller.signal);
    controller.abort();
    const result = await searching;

    expect(causeOf(result)).toBe('unavailable');
  });
});

const ARK = unwrap(CatalogRecordId.of('ark:/12148/cb46889296x'));

/** What asking for a full record answered: its ARK and format, nothing, or why it failed. */
async function fullRecordOf(catalog: BnfSruCatalogAdapter, id = ARK) {
  const result = await catalog.findFull(id, never);
  return result.ok ? [result.value?.id.value, result.value?.format] : result.error.cause;
}

describe('BnfSruCatalogAdapter, one full record by its ARK', () => {
  it('asks the record in UNIMARC, and reads it', async () => {
    const bnf = new RecordedBnf();

    const found = await fullRecordOf(new BnfSruCatalogAdapter(bnf.fetch));

    expect(found).toStrictEqual(['ark:/12148/cb46889296x', 'unimarc']);
    expect(bnf.requests.map((request) => request.url)).toStrictEqual([RECORDINGS['record-by-ark']]);
  });

  it('finds nothing under an ARK the catalogue no longer has', async () => {
    const catalog = answering(async () => new Response(EMPTY_PAGE));

    await expect(fullRecordOf(catalog)).resolves.toStrictEqual([undefined, undefined]);
  });

  it('refuses another record than the one asked', async () => {
    const other = unwrap(CatalogRecordId.of('ark:/12148/cb00000000x'));
    const catalog = answering(async () => new Response(await recorded('record-by-ark')));

    await expect(fullRecordOf(catalog, other)).resolves.toBe('invalid_response');
  });

  it('says the catalogue is unavailable when it does not answer', async () => {
    const catalog = answering(async () => new Response('', { status: 503 }));

    await expect(fullRecordOf(catalog)).resolves.toBe('unavailable');
  });
});
