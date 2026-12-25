import {
  GoogleIdentityProviderAdapter,
  StubIdentityProviderAdapter,
} from '@pick-a-book/access-infrastructure';
import { describe, expect, it } from 'vitest';

import { createIdentityProvider } from './identity-provider.factory';

describe('createIdentityProvider', () => {
  it('binds the stub', () => {
    expect(createIdentityProvider({ provider: 'stub' }, 'http://localhost:4200')).toBeInstanceOf(
      StubIdentityProviderAdapter,
    );
  });

  it('binds Google', () => {
    const google = { provider: 'google', clientId: 'a-client', clientSecret: 'a-secret' } as const;

    expect(createIdentityProvider(google, 'https://front.example')).toBeInstanceOf(
      GoogleIdentityProviderAdapter,
    );
  });
});
