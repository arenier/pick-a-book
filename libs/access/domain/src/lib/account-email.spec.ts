import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { AccountEmail } from './account-email.js';
import { kindOf, messageOf } from './testing/results.js';

describe('AccountEmail', () => {
  it('is the same account however it is typed', () => {
    const typed = unwrap(AccountEmail.of('  Lectrice@Example.TEST '));

    expect(typed.value).toBe('lectrice@example.test');
    expect(typed.equals(unwrap(AccountEmail.of('lectrice@example.test')))).toBe(true);
    expect(typed.equals(unwrap(AccountEmail.of('autre@example.test')))).toBe(false);
  });

  it('accepts an address of 254 characters', () => {
    expect(kindOf(AccountEmail.of(`${'a'.repeat(241)}@example.test`))).toBe('ok');
  });

  it.each([
    ['nothing', '   '],
    ['no at sign', 'lectrice.example.test'],
    ['two at signs', 'lectrice@example@test'],
    ['nothing before the at sign', '@example.test'],
    ['nothing after the at sign', 'lectrice@'],
    ['a space inside', 'lec trice@example.test'],
    ['255 characters', `${'a'.repeat(242)}@example.test`],
  ])('refuses %s', (_case, raw) => {
    expect(kindOf(AccountEmail.of(raw))).toBe('invalid-value');
  });

  // The message ends in the log of a boot that fails, and an address is personal data (FR-012).
  it('never quotes the address it refuses', () => {
    expect(messageOf(AccountEmail.of('lectrice@example@test'))).not.toContain('lectrice');
  });
});
