import { describe, expect, it } from 'vitest';

import { AuthorityId } from './authority-id.js';

describe('AuthorityId', () => {
  it('keeps the identifier as the catalogue gives it, trimmed', () => {
    const id = AuthorityId.of('  ark:/12148/cb11894767w ');

    expect(id.ok && id.value.value).toBe('ark:/12148/cb11894767w');
  });

  it.each([
    ['an empty identifier', ''],
    ['a blank identifier', '   '],
    ['an identifier over 200 characters', 'x'.repeat(201)],
  ])('refuses %s', (_case, raw) => {
    const id = AuthorityId.of(raw);

    expect(id.ok || id.error.kind).toBe('invalid-value');
  });

  it('equals the same identifier, and no other', () => {
    const id = AuthorityId.of('ark:/12148/cb11894767w');
    const same = AuthorityId.of('ark:/12148/cb11894767w');
    const other = AuthorityId.of('ark:/12148/cb00000000x');

    expect(id.ok && same.ok && id.value.equals(same.value)).toBe(true);
    expect(id.ok && other.ok && id.value.equals(other.value)).toBe(false);
  });
});
