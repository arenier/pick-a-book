import {
  type AllowedAccounts,
  DeviceNotRecognised,
  Secret,
  type SecretsPort,
  type Session,
  type SessionRepositoryPort,
} from '@pick-a-book/access-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';

import type { RecognisedDeviceDto } from './recognised-device.dto.js';

export interface RecogniseDeviceCommand {
  readonly sessionId: string;
  readonly now: Date;
}

/**
 * Says whether a device signed in (ADR 0017): its session is open, was used in the last 180 days,
 * and its account is still allowed. That of an account taken off the list is closed for good.
 */
export class RecogniseDeviceUseCase {
  constructor(
    private readonly allowedAccounts: AllowedAccounts,
    private readonly sessions: SessionRepositoryPort,
    private readonly secrets: SecretsPort,
  ) {}

  async execute(
    command: RecogniseDeviceCommand,
  ): Promise<Result<RecognisedDeviceDto, DeviceNotRecognised>> {
    const secret = Secret.of(command.sessionId);
    if (!secret.ok) {
      return err(new DeviceNotRecognised());
    }

    const session = await this.sessions.find(this.secrets.fingerprint(secret.value)); // oxlint-disable-line unicorn/no-array-callback-reference -- a port's `find`, not an array's
    if (session === undefined || session.isExpiredAt(command.now)) {
      return err(new DeviceNotRecognised());
    }
    if (!this.belongsToAnAllowedAccount(session, secret.value)) {
      await this.sessions.delete(session.id);
      return err(new DeviceNotRecognised());
    }

    if (!session.isToBeRenewedAt(command.now)) {
      return ok({ renewed: false });
    }
    await this.sessions.touch(session.id, command.now);
    return ok({ renewed: true });
  }

  private belongsToAnAllowedAccount(session: Session, secret: Secret): boolean {
    return this.allowedAccounts.accounts.some((account) =>
      session.account.equals(this.secrets.accountFingerprint(secret, account)),
    );
  }
}
