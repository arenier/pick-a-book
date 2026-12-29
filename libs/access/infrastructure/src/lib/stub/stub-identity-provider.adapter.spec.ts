import { AccountEmail, ReturnAddress, SignInAttempt } from '@pick-a-book/access-domain';
import { ok, unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { aFingerprint, aSecret } from '../testing/values.js';
import { StubIdentityProviderAdapter } from './stub-identity-provider.adapter.js';

const adapter = new StubIdentityProviderAdapter('http://localhost:4200/api/sign-in/callback');

const attempt = SignInAttempt.of({
  id: aFingerprint(),
  state: aSecret(),
  nonce: aSecret(),
  codeVerifier: aSecret(),
  returnAddress: ReturnAddress.startPage(),
  createdAt: new Date('2026-03-01T08:00:00.000Z'),
});

describe('StubIdentityProviderAdapter', () => {
  it('sends the browser straight back, with the state it left with', async () => {
    await expect(adapter.authorizationUrl(attempt)).resolves.toBe(
      `http://localhost:4200/api/sign-in/callback?code=stub&state=${attempt.state.value}`,
    );
  });

  it('identifies one account, that of the developer', async () => {
    await expect(adapter.identify()).resolves.toStrictEqual(
      ok({ kind: 'identified', account: unwrap(AccountEmail.of('dev@example.test')) }),
    );
  });
});
