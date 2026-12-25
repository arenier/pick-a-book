import {
  Secret,
  type SecretsPort,
  type SessionRepositoryPort,
  type SignInAttemptRepositoryPort,
} from '@pick-a-book/access-domain';

export type SignOutCommand =
  | { readonly from: 'this-device'; readonly sessionId: string }
  | { readonly from: 'every-device' };

/** Closes this device, or every one. Closing one that is already closed is a success. */
export class SignOutUseCase {
  constructor(
    private readonly sessions: SessionRepositoryPort,
    private readonly attempts: SignInAttemptRepositoryPort,
    private readonly secrets: SecretsPort,
  ) {}

  async execute(command: SignOutCommand): Promise<void> {
    if (command.from === 'every-device') {
      // The sign-ins under way too: one left would open a session a moment later. The one whose return
      // the provider is checking right now escapes (docs/tech-debt/appareils-qui-echappent-a-un-retrait.md).
      await this.attempts.deleteAll();
      await this.sessions.deleteAll();
      return;
    }

    const secret = Secret.of(command.sessionId);
    if (secret.ok) {
      await this.sessions.delete(this.secrets.fingerprint(secret.value));
    }
  }
}
