import type { Provider } from '@nestjs/common';
import {
  CompleteSignInUseCase,
  RecogniseDeviceUseCase,
  SignOutUseCase,
  StartSignInUseCase,
} from '@pick-a-book/access-application';
import {
  IDENTITY_PROVIDER_PORT,
  type IdentityProviderPort,
  SECRETS_PORT,
  type SecretsPort,
  SESSION_REPOSITORY_PORT,
  type SessionRepositoryPort,
  SIGN_IN_ATTEMPT_REPOSITORY_PORT,
  type SignInAttemptRepositoryPort,
} from '@pick-a-book/access-domain';

import type { SignInConfiguration } from '../config/sign-in';

/** The use cases of access, each over the ports it needs and the configured accounts. */
export function providersOfUseCases({ allowedAccounts }: SignInConfiguration): Provider[] {
  return [
    {
      provide: RecogniseDeviceUseCase,
      useFactory: (sessions: SessionRepositoryPort, secrets: SecretsPort) =>
        new RecogniseDeviceUseCase(allowedAccounts, sessions, secrets),
      inject: [SESSION_REPOSITORY_PORT, SECRETS_PORT],
    },
    {
      provide: StartSignInUseCase,
      useFactory: (
        sessions: SessionRepositoryPort,
        attempts: SignInAttemptRepositoryPort,
        provider: IdentityProviderPort,
        secrets: SecretsPort,
      ) => new StartSignInUseCase(sessions, attempts, provider, secrets),
      inject: [
        SESSION_REPOSITORY_PORT,
        SIGN_IN_ATTEMPT_REPOSITORY_PORT,
        IDENTITY_PROVIDER_PORT,
        SECRETS_PORT,
      ],
    },
    {
      provide: CompleteSignInUseCase,
      useFactory: (
        sessions: SessionRepositoryPort,
        attempts: SignInAttemptRepositoryPort,
        provider: IdentityProviderPort,
        secrets: SecretsPort,
      ) => new CompleteSignInUseCase(allowedAccounts, { sessions, attempts, provider, secrets }),
      inject: [
        SESSION_REPOSITORY_PORT,
        SIGN_IN_ATTEMPT_REPOSITORY_PORT,
        IDENTITY_PROVIDER_PORT,
        SECRETS_PORT,
      ],
    },
    {
      provide: SignOutUseCase,
      useFactory: (
        sessions: SessionRepositoryPort,
        attempts: SignInAttemptRepositoryPort,
        secrets: SecretsPort,
      ) => new SignOutUseCase(sessions, attempts, secrets),
      inject: [SESSION_REPOSITORY_PORT, SIGN_IN_ATTEMPT_REPOSITORY_PORT, SECRETS_PORT],
    },
  ];
}
