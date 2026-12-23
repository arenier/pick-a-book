import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { CatalogQuery } from './catalog-query.js';
import { kindOf } from './testing/results.js';

describe('CatalogQuery', () => {
  it('asks for a title and an author, in full records', () => {
    const query = CatalogQuery.of({
      title: ' La Peste ',
      author: 'Camus',
      maxRecords: 20,
      format: 'full',
    });

    expect({
      title: unwrap(query).title,
      author: unwrap(query).author,
      maxRecords: unwrap(query).maxRecords,
      format: unwrap(query).format,
    }).toStrictEqual({ title: 'La Peste', author: 'Camus', maxRecords: 20, format: 'full' });
  });

  // The author-only step asks for no title (research.md §6).
  it('asks for an author alone, in light records', () => {
    const query = CatalogQuery.of({ author: 'Camus', maxRecords: 100, format: 'light' });

    expect({ title: unwrap(query).title, format: unwrap(query).format }).toStrictEqual({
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

    expect(kindOf(query)).toBe('invalid-value');
  });

  it.each([0, 101, 2.5])('refuses to ask for %s records', (maxRecords) => {
    const query = CatalogQuery.of({ title: 'La Peste', maxRecords, format: 'full' });

    expect(kindOf(query)).toBe('invalid-value');
  });
});
