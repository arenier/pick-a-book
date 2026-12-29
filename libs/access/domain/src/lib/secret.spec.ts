import { inspect } from 'node:util';

import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { Secret } from './secret.js';
import { kindOf, messageOf } from './testing/results.js';

const value = 'Zm9yLXRoZS1zcGVjLW9ubHktbm90LWEtc2VjcmV0LTE';

describe('Secret', () => {
  it('reads back the 43 characters that 32 bytes make', () => {
    expect(unwrap(Secret.of(value)).value).toBe(value);
  });

  it.each([
    ['a character too few', value.slice(1)],
    ['a character too many', `${value}A`],
    ['a character of another alphabet', `${value.slice(1)}+`],
    ['nothing', ''],
  ])('refuses %s', (_case, raw) => {
    expect(kindOf(Secret.of(raw))).toBe('invalid-value');
  });

  it('never quotes what it refuses', () => {
    expect(messageOf(Secret.of(`${value}A`))).not.toContain(value);
  });

  // Whoever logs an object that holds one must not publish it (FR-010).
  it('does not show its value when it is printed', () => {
    const secret = unwrap(Secret.of(value));

    expect(String(secret)).not.toContain(value);
    expect(JSON.stringify({ secret })).not.toContain(value);
    expect(inspect({ secret })).not.toContain(value);
  });
});
