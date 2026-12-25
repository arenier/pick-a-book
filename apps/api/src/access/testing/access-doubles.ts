import type { TestingModuleBuilder } from '@nestjs/testing';
import {
  InMemorySessionRepository,
  InMemorySignInAttemptRepository,
  ScriptedIdentityProvider,
} from '@pick-a-book/access-application/testing';
import {
  AccountEmail,
  IDENTITY_PROVIDER_PORT,
  SESSION_REPOSITORY_PORT,
  SIGN_IN_ATTEMPT_REPOSITORY_PORT,
  Session,
} from '@pick-a-book/access-domain';
import { NodeSecretsAdapter } from '@pick-a-book/access-infrastructure';
import { ok, unwrap } from '@pick-a-book/shared-result';

import { loadEnvironment } from '../../config/environment';
import { CLOCK } from '../access-tokens';

/** The one account the specs allow. */
export const READER = 'lectrice@example.test';

/** Where the application is, for the specs. */
export const front = 'https://front.example';

export const accessEnvironment = loadEnvironment({
  DATABASE_URL: 'postgresql://user:secret@localhost:5433/db',
  BUCKET_NAME: 'pick-a-book-photos',
  NODE_ENV: 'test',
  WEB_ORIGIN: front,
  ALLOWED_ACCOUNTS: READER,
});

/** What the identity provider answers when the reader signs in. */
export const theReader = async () =>
  ok({ kind: 'identified', account: unwrap(AccountEmail.of(READER)) } as const);

/** The doubles under the routes of access, kept to prove what a request changed. */
export class AccessDoubles {
  readonly sessions = new InMemorySessionRepository();
  readonly attempts = new InMemorySignInAttemptRepository();
  readonly provider = new ScriptedIdentityProvider();
  readonly clock = { now: new Date('2026-03-01T08:00:00.000Z') };
  private readonly secrets = new NodeSecretsAdapter();

  bindIn(builder: TestingModuleBuilder): TestingModuleBuilder {
    return builder
      .overrideProvider(SESSION_REPOSITORY_PORT)
      .useValue(this.sessions)
      .overrideProvider(SIGN_IN_ATTEMPT_REPOSITORY_PORT)
      .useValue(this.attempts)
      .overrideProvider(IDENTITY_PROVIDER_PORT)
      .useValue(this.provider)
      .overrideProvider(CLOCK)
      .useValue(() => this.clock.now);
  }

  /** A device of the reader that signed in at the current instant: the cookie it holds. */
  async aSignedInDevice(): Promise<string> {
    const secret = this.secrets.generate();
    await this.sessions.save(
      Session.open({
        id: this.secrets.fingerprint(secret),
        account: this.secrets.accountFingerprint(secret, unwrap(AccountEmail.of(READER))),
        now: this.clock.now,
      }),
    );
    return `__session=s.${secret.value}`;
  }
}
