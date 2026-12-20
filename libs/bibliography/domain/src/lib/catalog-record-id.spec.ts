import { describe, expect, it } from 'vitest';

import { CatalogRecordId } from './catalog-record-id.js';

describe('CatalogRecordId', () => {
  it('keeps the identifier as the catalogue gives it, trimmed', () => {
    const id = CatalogRecordId.of('  ark:/12148/cb35487063b ');

    expect(id.ok && id.value.value).toBe('ark:/12148/cb35487063b');
  });

  it.each([
    ['an empty identifier', ''],
    ['a blank identifier', '   '],
    ['an identifier over 200 characters', 'x'.repeat(201)],
  ])('refuses %s', (_case, raw) => {
    const id = CatalogRecordId.of(raw);

    expect(id.ok || id.error.kind).toBe('invalid-value');
  });

  it('equals the same identifier, and no other', () => {
    const id = CatalogRecordId.of('ark:/12148/cb35487063b');
    const same = CatalogRecordId.of('ark:/12148/cb35487063b');
    const other = CatalogRecordId.of('ark:/12148/cb00000000x');

    expect(id.ok && same.ok && id.value.equals(same.value)).toBe(true);
    expect(id.ok && other.ok && id.value.equals(other.value)).toBe(false);
  });
});
