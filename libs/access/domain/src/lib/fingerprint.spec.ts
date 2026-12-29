import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { Fingerprint } from './fingerprint.js';
import { kindOf } from './testing/results.js';

describe('Fingerprint', () => {
  it('compares by value', () => {
    const one = unwrap(Fingerprint.of('a'.repeat(64)));

    expect(one.equals(unwrap(Fingerprint.of('a'.repeat(64))))).toBe(true);
    expect(one.equals(unwrap(Fingerprint.of('b'.repeat(64))))).toBe(false);
  });

  // What is stored must never be the secret itself, written there by mistake (FR-011).
  it.each([
    ['a secret', 'Zm9yLXRoZS1zcGVjLW9ubHktbm90LWEtc2VjcmV0LTE'],
    ['a digest cut short', 'a'.repeat(63)],
    ['nothing', ''],
  ])('refuses %s', (_case, raw) => {
    expect(kindOf(Fingerprint.of(raw))).toBe('invalid-value');
  });
});
