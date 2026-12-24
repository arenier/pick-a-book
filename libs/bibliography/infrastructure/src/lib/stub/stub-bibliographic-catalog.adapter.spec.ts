import {
  CatalogQuery,
  CatalogRecordId,
  MatchingSettings,
  ReadBook,
  matchBook,
  type CatalogFormat,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { BnfBookDetailsReaderAdapter } from '../bnf/bnf-book-details-reader.adapter.js';
import { StubBibliographicCatalogAdapter } from './stub-bibliographic-catalog.adapter.js';

const catalog = new StubBibliographicCatalogAdapter();
const never = new AbortController().signal;

async function search(fields: {
  title?: string;
  author?: string;
  maxRecords?: number;
  format?: CatalogFormat;
}) {
  const query = unwrap(CatalogQuery.of({ maxRecords: 20, format: 'full', ...fields }));
  return unwrap(await catalog.search(query, never)).records;
}

/** The verdict the domain reaches on what the stub answers for a title and an author. */
async function verdictFor(title: string, author: string) {
  const records = await search({ title, author });
  return matchBook(unwrap(ReadBook.of(title, author)), records, MatchingSettings.defaults())
    .verdict;
}

describe('StubBibliographicCatalogAdapter, the books of the stub scanner', () => {
  it('is named stub', () => {
    expect(catalog.name.value).toBe('stub');
  });

  it.each([
    ["L'Amant", 'Marguerite Duras'],
    ['Les Choses', 'Georges Perec'],
    ['La Place', 'Annie Ernaux'],
  ])('confirms « %s » by %s', async (title, author) => {
    await expect(verdictFor(title, author)).resolves.toBe('confirmed');
  });

  it('knows two editions of « L’Amant »', async () => {
    const records = await search({ title: "L'Amant" });

    expect(records.map((record) => record.title)).toStrictEqual(["L'amant", "L'amant"]);
  });

  it('knows another « La Place » by another author', async () => {
    const records = await search({ title: 'La Place' });

    expect(records.map((record) => record.authors.at(0)?.name)).toStrictEqual([
      'Ernaux, Annie',
      'Dupuis, Henri',
    ]);
  });

  it('knows nothing close to « Titre peu lisible »', async () => {
    await expect(search({ title: 'Titre peu lisible' })).resolves.toStrictEqual([]);
    await expect(search({ author: 'Auteur peu lisible', maxRecords: 100 })).resolves.toStrictEqual(
      [],
    );
  });
});

describe('StubBibliographicCatalogAdapter, the query it answers', () => {
  it('finds an author written in either order, accents and case aside', async () => {
    const records = await search({ author: 'georges PÉREC', format: 'light', maxRecords: 100 });

    expect(records.map((record) => record.title)).toStrictEqual(['Les choses']);
  });

  it('finds nothing when only some words of the title are in a record', async () => {
    await expect(search({ title: 'La Cuisine' })).resolves.toStrictEqual([]);
  });

  it('answers no more records than the query asks for', async () => {
    const records = await search({ title: "L'Amant", maxRecords: 1 });

    expect(records).toHaveLength(1);
  });
});

// What the card of a book can show, without the BnF (specs/004-bibliographic-enrichment).
describe('StubBibliographicCatalogAdapter, the details of its books', () => {
  const reader = new BnfBookDetailsReaderAdapter();

  it('knows « L’Amant » in full, its price in francs', async () => {
    const records = await search({ title: "L'Amant", maxRecords: 1 });

    const details = records.map((record) => reader.read(record));

    expect(
      details.map(({ genre, edition }) => [genre, edition.pages, edition.price?.currency]),
    ).toStrictEqual([['803', 142, 'FRF']]);
  });

  it('knows « La Place » light, then in full when it is asked', async () => {
    const light = await search({ author: 'Annie Ernaux' });
    const id = unwrap(CatalogRecordId.of('ark:/12148/cbstubplace1'));

    const full = unwrap(await catalog.findFull(id, never));

    expect(light.map((record) => record.format)).toStrictEqual(['dublin-core']);
    expect(full?.format).toBe('unimarc');
  });

  it('has no full record under an ARK it does not know', async () => {
    const id = unwrap(CatalogRecordId.of('ark:/12148/cbnothing'));

    await expect(catalog.findFull(id, never)).resolves.toStrictEqual({
      ok: true,
      value: undefined,
    });
  });
});
