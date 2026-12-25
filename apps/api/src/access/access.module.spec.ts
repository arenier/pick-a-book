import { Test } from '@nestjs/testing';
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
  StubIdentityProviderAdapter,
} from '@pick-a-book/access-infrastructure';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UnusedDatabaseModule } from '../database/testing/unused-database.module';
import { CLOCK, type Clock } from './access-tokens';
import { AccessModule } from './access.module';
import { accessEnvironment } from './testing/access-doubles';

const buildModule = async () =>
  Test.createTestingModule({
    imports: [UnusedDatabaseModule, AccessModule.withEnvironment(accessEnvironment)],
  }).compile();

// The HTTP specs replace all of these with doubles, and would not see one bound to another.
describe('AccessModule', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [SESSION_REPOSITORY_PORT, DrizzleSessionRepositoryAdapter],
    [SIGN_IN_ATTEMPT_REPOSITORY_PORT, DrizzleSignInAttemptRepositoryAdapter],
    [SECRETS_PORT, NodeSecretsAdapter],
    [IDENTITY_PROVIDER_PORT, StubIdentityProviderAdapter],
  ])('binds %s to its adapter', async (port, adapter) => {
    const testing = await buildModule();

    expect(testing.get(port)).toBeInstanceOf(adapter);
  });

  it('reads the time from the clock of the machine', async () => {
    const now = new Date('2026-03-01T08:00:00.000Z');
    const testing = await buildModule();
    vi.useFakeTimers({ now });

    expect(testing.get<Clock>(CLOCK)()).toStrictEqual(now);
  });
});
