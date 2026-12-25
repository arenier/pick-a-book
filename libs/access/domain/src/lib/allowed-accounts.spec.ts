import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { AccountEmail } from './account-email.js';
import { AllowedAccounts } from './allowed-accounts.js';
import { kindOf } from './testing/results.js';

const account = (raw: string) => unwrap(AccountEmail.of(raw));

describe('AllowedAccounts', () => {
  it('lets in the accounts it lists, and no other', () => {
    const allowed = unwrap(
      AllowedAccounts.of([account('lectrice@example.test'), account('ami@example.test')]),
    );

    expect(allowed.allows(account('Ami@example.test'))).toBe(true);
    expect(allowed.allows(account('inconnu@example.test'))).toBe(false);
  });

  // An empty list would lock everybody out, and look like a sign-in that fails.
  it('is never empty', () => {
    expect(kindOf(AllowedAccounts.of([]))).toBe('invalid-value');
  });
});
