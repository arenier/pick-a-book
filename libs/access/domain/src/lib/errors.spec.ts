import { describe, expect, it } from 'vitest';

import { AccountNotAllowed } from './account-not-allowed.error.js';
import { DeviceNotRecognised } from './device-not-recognised.error.js';
import { IdentityNotProven } from './identity-not-proven.error.js';
import { IdentityProviderUnavailable } from './identity-provider-unavailable.error.js';
import { SignInExpired } from './sign-in-expired.error.js';

describe('the errors of access', () => {
  // The kind is what `apps/api` translates: two errors of one kind would be answered alike.
  it('each have a kind of their own', () => {
    const kinds = [
      new AccountNotAllowed(),
      new DeviceNotRecognised(),
      new IdentityNotProven('a-reason'),
      new IdentityProviderUnavailable('a-reason'),
      new SignInExpired(),
    ].map((error) => error.kind);

    expect(kinds).toStrictEqual([
      'account-not-allowed',
      'device-not-recognised',
      'identity-not-proven',
      'identity-provider-unavailable',
      'sign-in-expired',
    ]);
  });
});
