import { describe, expect, it } from 'vitest';

import { CatalogName } from './catalog-name.js';

describe('CatalogName', () => {
  it.each(['bnf', 'stub', 'offline', 'google-books'])('accepts %s', (raw) => {
    const name = CatalogName.of(raw);

    expect(name.ok && name.value.value).toBe(raw);
  });

  it.each([
    ['an empty name', ''],
    ['capitals', 'BnF'],
    ['a space', 'bn f'],
    ['an underscore', 'bnf_sru'],
  ])('refuses %s', (_case, raw) => {
    const name = CatalogName.of(raw);

    expect(name.ok || name.error.kind).toBe('invalid-value');
  });
});
