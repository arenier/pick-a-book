import {
  type AccountEmail,
  AccountNotAllowed,
  type AllowedAccounts,
  type IdentificationFailure,
  type IdentityProviderPort,
  ReturnAddress,
  Secret,
  type SecretsPort,
  Session,
  type SessionRepositoryPort,
  type SignInAttempt,
  type SignInAttemptRepositoryPort,
  SignInExpired,
} from '@pick-a-book/access-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';

import type { CompletedSignInDto } from './completed-sign-in.dto.js';

export interface CompleteSignInCommand {
  /** What the browser held when it came back. */
  readonly attemptId: string | undefined;
  /** The `state` it came back with. */
  readonly state: string | undefined;
  /** The whole query string it came back with, for the provider to read. */
  readonly query: string;
  readonly now: Date;
}

export interface CompleteSignInFailure {
  readonly error: SignInExpired | IdentificationFailure;
  /** Where the user was going: the start page when the return matches no sign-in. */
  readonly returnTo: string;
}

export interface CompleteSignInPorts {
  readonly sessions: SessionRepositoryPort;
  readonly attempts: SignInAttemptRepositoryPort;
  readonly provider: IdentityProviderPort;
  readonly secrets: SecretsPort;
}

/**
 * Ends a sign-in: uses it up, has the provider say who signs in, and opens a session for an allowed
 * account, always under a new identifier (ADR 0017).
 */
export class CompleteSignInUseCase {
  constructor(
    private readonly allowedAccounts: AllowedAccounts,
    private readonly ports: CompleteSignInPorts,
  ) {}

  async execute(
    command: CompleteSignInCommand,
  ): Promise<Result<CompletedSignInDto, CompleteSignInFailure>> {
    // Before the provider is asked: a return replayed during the call finds nothing.
    const attempt = await this.consumeAttempt(command);
    if (attempt === undefined) {
      return err({ error: new SignInExpired(), returnTo: ReturnAddress.startPage().value });
    }

    const returnTo = attempt.returnAddress.value;
    const identified = await this.ports.provider.identify(command.query, attempt);
    if (!identified.ok) {
      return err({ error: identified.error, returnTo });
    }
    if (identified.value.kind === 'given-up') {
      return ok({ kind: 'given-up', returnTo });
    }

    const { account } = identified.value;
    if (!this.allowedAccounts.allows(account)) {
      return err({ error: new AccountNotAllowed(), returnTo });
    }
    return ok({
      kind: 'signed-in',
      sessionId: await this.openSession(account, command.now),
      returnTo,
    });
  }

  private async consumeAttempt(command: CompleteSignInCommand): Promise<SignInAttempt | undefined> {
    const secret = Secret.of(command.attemptId ?? '');
    const state = Secret.of(command.state ?? '');
    if (!secret.ok || !state.ok) {
      return undefined;
    }

    const { attempts, secrets } = this.ports;
    const attempt = await attempts.consume(secrets.fingerprint(secret.value), state.value);
    return attempt?.isExpiredAt(command.now) === true ? undefined : attempt;
  }

  private async openSession(account: AccountEmail, now: Date): Promise<string> {
    const { sessions, secrets } = this.ports;
    const secret = secrets.generate();
    await sessions.save(
      Session.open({
        id: secrets.fingerprint(secret),
        account: secrets.accountFingerprint(secret, account),
        now,
      }),
    );
    return secret.value;
  }
}
