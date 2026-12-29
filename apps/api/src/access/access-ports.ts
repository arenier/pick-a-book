import type { Provider } from '@nestjs/common';
import {
  IDENTITY_PROVIDER_PORT,
  SECRETS_PORT,
  SESSION_REPOSITORY_PORT,
  SIGN_IN_ATTEMPT_REPOSITORY_PORT,
} from '@pick-a-book/access-domain';
import {
  DrizzleSessionRepositoryAdapter,
  DrizzleSignInAttemptRepositoryAdapter,
  NodeSecretsAdapter,
} from '@pick-a-book/access-infrastructure';
import type { Pool } from 'pg';

import type { Environment } from '../config/environment';
import { DATABASE_POOL } from '../database/database.module';
import { createIdentityProvider } from './identity-provider.factory';

/** Each port of access, bound to its adapter. */
export function providersOfPorts({
  signIn,
  webOrigin,
}: Pick<Environment, 'signIn' | 'webOrigin'>): Provider[] {
  return [
    { provide: SECRETS_PORT, useValue: new NodeSecretsAdapter() },
    { provide: IDENTITY_PROVIDER_PORT, useValue: createIdentityProvider(signIn, webOrigin) },
    {
      provide: SESSION_REPOSITORY_PORT,
      useFactory: (pool: Pool) => new DrizzleSessionRepositoryAdapter(pool),
      inject: [DATABASE_POOL],
    },
    {
      provide: SIGN_IN_ATTEMPT_REPOSITORY_PORT,
      useFactory: (pool: Pool) => new DrizzleSignInAttemptRepositoryAdapter(pool),
      inject: [DATABASE_POOL],
    },
  ];
}
