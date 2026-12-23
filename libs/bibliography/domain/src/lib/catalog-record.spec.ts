import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { CatalogRecord, type CatalogRecordFields } from './catalog-record.js';
import { kindOf } from './testing/results.js';

const laPeste = {
  id: 'ark:/12148/cb35487063b',
  title: 'La peste',
  titleComplement: 'roman',
  authors: [
    { name: 'Camus, Albert', role: 'main', authorityId: 'ark:/12148/cb11894767w' },
    { name: 'Tardi, Jacques', role: 'secondary' },
  ],
  context: { collection: 'Folio', publisher: 'Gallimard' },
  raw: '<record>…</record>',
  format: 'unimarc',
} satisfies CatalogRecordFields;

describe('CatalogRecord', () => {
  it('describes a record as the catalogue gives it', () => {
    const record = unwrap(CatalogRecord.of(laPeste));

    expect({
      id: record.id.value,
      title: record.title,
      titleComplement: record.titleComplement,
      authors: record.authors.map(({ name, role, authorityId }) => ({
        name,
        role,
        authorityId: authorityId?.value,
      })),
      context: record.context,
      raw: record.raw,
      format: record.format,
    }).toStrictEqual({
      id: 'ark:/12148/cb35487063b',
      title: 'La peste',
      titleComplement: 'roman',
      authors: [
        { name: 'Camus, Albert', role: 'main', authorityId: 'ark:/12148/cb11894767w' },
        { name: 'Tardi, Jacques', role: 'secondary', authorityId: undefined },
      ],
      context: { collection: 'Folio', publisher: 'Gallimard' },
      raw: '<record>…</record>',
      format: 'unimarc',
    });
  });
});

describe('CatalogRecord, what it accepts and refuses', () => {
  it('may name no author at all', () => {
    const record = CatalogRecord.of({ ...laPeste, authors: [] });

    expect(unwrap(record).authors).toStrictEqual([]);
  });

  it.each([
    ['an empty id', { ...laPeste, id: '' }],
    ['an empty title', { ...laPeste, title: '  ' }],
    ['an author with no name', { ...laPeste, authors: [{ name: ' ', role: 'main' as const }] }],
    [
      'an empty authority id',
      { ...laPeste, authors: [{ name: 'Camus', role: 'main' as const, authorityId: '' }] },
    ],
    ['a negative volume', { ...laPeste, context: { volume: -1 } }],
  ])('refuses %s', (_case, fields) => {
    const record = CatalogRecord.of(fields);

    expect(kindOf(record)).toBe('invalid-value');
  });
});
