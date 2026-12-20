import { describe, expect, it } from 'vitest';

import { CatalogQuery } from './catalog-query.js';

describe('CatalogQuery', () => {
  it('asks for a title and an author, in full records', () => {
    const query = CatalogQuery.of({
      title: ' La Peste ',
      author: 'Camus',
      maxRecords: 20,
      format: 'full',
    });

    expect(
      query.ok && {
        title: query.value.title,
        author: query.value.author,
        maxRecords: query.value.maxRecords,
        format: query.value.format,
      },
    ).toStrictEqual({ title: 'La Peste', author: 'Camus', maxRecords: 20, format: 'full' });
  });

  // The author-only step asks for no title (research.md §6).
  it('asks for an author alone, in light records', () => {
    const query = CatalogQuery.of({ author: 'Camus', maxRecords: 100, format: 'light' });

    expect(query.ok && { title: query.value.title, format: query.value.format }).toStrictEqual({
      title: undefined,
      format: 'light',
    });
  });

  it.each([
    ['neither a title nor an author', {}],
    ['a blank title and no author', { title: '  ' }],
    ['a blank author and no title', { author: '' }],
  ])('refuses %s', (_case, terms) => {
    const query = CatalogQuery.of({ ...terms, maxRecords: 20, format: 'full' });

    expect(query.ok || query.error.kind).toBe('invalid-value');
  });

  it.each([0, 101, 2.5])('refuses to ask for %s records', (maxRecords) => {
    const query = CatalogQuery.of({ title: 'La Peste', maxRecords, format: 'full' });

    expect(query.ok || query.error.kind).toBe('invalid-value');
  });
});
