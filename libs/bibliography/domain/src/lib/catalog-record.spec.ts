import { describe, expect, it } from 'vitest';

import { CatalogRecord, type CatalogRecordFields } from './catalog-record.js';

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
    const record = CatalogRecord.of(laPeste);

    expect(
      record.ok && {
        id: record.value.id.value,
        title: record.value.title,
        titleComplement: record.value.titleComplement,
        authors: record.value.authors.map((author) => ({
          name: author.name,
          role: author.role,
          authorityId: author.authorityId?.value,
        })),
        context: record.value.context,
        raw: record.value.raw,
        format: record.value.format,
      },
    ).toStrictEqual({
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

  it('may name no author at all', () => {
    const record = CatalogRecord.of({ ...laPeste, authors: [] });

    expect(record.ok && record.value.authors).toStrictEqual([]);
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

    expect(record.ok || record.error.kind).toBe('invalid-value');
  });
});
