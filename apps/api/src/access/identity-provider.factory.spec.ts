import { ReturnAddress, SignInAttempt } from '@pick-a-book/access-domain';
import { NodeSecretsAdapter } from '@pick-a-book/access-infrastructure';
import { describe, expect, it } from 'vitest';

import { createIdentityProvider } from './identity-provider.factory';

const secrets = new NodeSecretsAdapter();

const attempt = SignInAttempt.of({
  id: secrets.fingerprint(secrets.generate()),
  state: secrets.generate(),
  nonce: secrets.generate(),
  codeVerifier: secrets.generate(),
  returnAddress: ReturnAddress.startPage(),
  createdAt: new Date('2026-03-01T08:00:00.000Z'),
});

/** Read from where the browser is sent: a wrong value there would fail every sign-in. */
describe('createIdentityProvider', () => {
  it('binds the stub, which brings the browser back through the relayed address', async () => {
    const provider = createIdentityProvider({ provider: 'stub' }, 'http://localhost:4200');

    const url = new URL(await provider.authorizationUrl(attempt));

    expect(`${url.origin}${url.pathname}`).toBe('http://localhost:4200/api/sign-in/callback');
  });

  it('binds Google, with our client and the address declared there', async () => {
    const google = { provider: 'google', clientId: 'a-client', clientSecret: 'a-secret' } as const;
    const provider = createIdentityProvider(google, 'https://front.example');

    const url = new URL(await provider.authorizationUrl(attempt));

    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('client_id')).toBe('a-client');
    expect(url.searchParams.get('redirect_uri')).toBe('https://front.example/api/sign-in/callback');
    expect(url.href).not.toContain('a-secret');
  });
});
