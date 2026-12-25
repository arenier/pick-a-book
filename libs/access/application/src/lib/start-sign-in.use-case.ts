import {
  type IdentityProviderPort,
  ReturnAddress,
  type SecretsPort,
  type SessionRepositoryPort,
  SignInAttempt,
  type SignInAttemptRepositoryPort,
} from '@pick-a-book/access-domain';

import type { StartedSignInDto } from './started-sign-in.dto.js';

export interface StartSignInCommand {
  /** The address of the application to come back to, as the browser says it. */
  readonly returnTo: string | undefined;
  readonly now: Date;
}

/**
 * Starts a sign-in: keeps what its return will have to prove, and says where to send the browser.
 * It also deletes what expired, in both storages: no scheduled task does.
 */
export class StartSignInUseCase {
  constructor(
    private readonly sessions: SessionRepositoryPort,
    private readonly attempts: SignInAttemptRepositoryPort,
    private readonly provider: IdentityProviderPort,
    private readonly secrets: SecretsPort,
  ) {}

  async execute(command: StartSignInCommand): Promise<StartedSignInDto> {
    await Promise.all([
      this.sessions.deleteExpired(command.now),
      this.attempts.deleteExpired(command.now),
    ]);

    const attemptSecret = this.secrets.generate();
    const attempt = SignInAttempt.of({
      id: this.secrets.fingerprint(attemptSecret),
      state: this.secrets.generate(),
      nonce: this.secrets.generate(),
      codeVerifier: this.secrets.generate(),
      returnAddress: ReturnAddress.of(command.returnTo),
      createdAt: command.now,
    });
    await this.attempts.save(attempt);

    return {
      attemptId: attemptSecret.value,
      authorizationUrl: await this.provider.authorizationUrl(attempt),
    };
  }
}
