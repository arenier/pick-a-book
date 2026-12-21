import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { AuthorityId } from './authority-id.js';
import { kindOf } from './testing/results.js';

describe('AuthorityId', () => {
  it('keeps the identifier as the catalogue gives it, trimmed', () => {
    const id = AuthorityId.of('  ark:/12148/cb11894767w ');

    expect(unwrap(id).value).toBe('ark:/12148/cb11894767w');
  });

  it.each([
    ['an empty identifier', ''],
    ['a blank identifier', '   '],
    ['an identifier over 200 characters', 'x'.repeat(201)],
  ])('refuses %s', (_case, raw) => {
    const id = AuthorityId.of(raw);

    expect(kindOf(id)).toBe('invalid-value');
  });

  it('equals the same identifier, and no other', () => {
    const id = AuthorityId.of('ark:/12148/cb11894767w');
    const same = AuthorityId.of('ark:/12148/cb11894767w');
    const other = AuthorityId.of('ark:/12148/cb00000000x');

    expect(unwrap(id).equals(unwrap(same))).toBe(true);
    expect(unwrap(id).equals(unwrap(other))).toBe(false);
  });
});
