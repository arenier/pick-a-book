import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { CatalogName } from './catalog-name.js';
import { kindOf } from './testing/results.js';

describe('CatalogName', () => {
  it.each(['bnf', 'stub', 'offline', 'google-books'])('accepts %s', (raw) => {
    const name = CatalogName.of(raw);

    expect(unwrap(name).value).toBe(raw);
  });

  it.each([
    ['an empty name', ''],
    ['capitals', 'BnF'],
    ['a space', 'bn f'],
    ['an underscore', 'bnf_sru'],
  ])('refuses %s', (_case, raw) => {
    const name = CatalogName.of(raw);

    expect(kindOf(name)).toBe('invalid-value');
  });
});
