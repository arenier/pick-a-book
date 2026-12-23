import { describe, expect, it } from 'vitest';

import { isNotVerifiedCause, NOT_VERIFIED_CAUSES } from './not-verified-cause.js';

describe('NotVerifiedCause', () => {
  it('names why the catalogue could not judge', () => {
    expect(NOT_VERIFIED_CAUSES).toStrictEqual(['unavailable', 'timeout', 'invalid_response']);
  });

  it.each(NOT_VERIFIED_CAUSES)('reads %s back from storage', (stored) => {
    expect(isNotVerifiedCause(stored)).toBe(true);
  });

  it.each([
    ['an unknown cause', 'refused'],
    ['no value', undefined],
  ])('refuses %s', (_case, stored) => {
    expect(isNotVerifiedCause(stored)).toBe(false);
  });
});
