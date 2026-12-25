import type { Fingerprint } from './fingerprint.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long an unused session lasts (ADR 0017). */
export const SESSION_LIFETIME_MS = 180 * DAY_MS;

/** How often a use is written down: once a day, so that a request does not cost a write. */
const RENEWAL_PERIOD_MS = DAY_MS;

export interface SessionState {
  readonly id: Fingerprint;
  readonly account: Fingerprint;
  readonly createdAt: Date;
  readonly lastUsedAt: Date;
}

/** The latest last use that is expired at `now`: what a storage deletes, what `isExpiredAt` refuses. */
export function lastUseThatExpiresAt(now: Date): Date {
  return new Date(now.getTime() - SESSION_LIFETIME_MS);
}

/** A device that signed in, known by fingerprints alone (specs/005-authentication, FR-011). */
export class Session {
  readonly id: Fingerprint;
  readonly account: Fingerprint;
  readonly createdAt: Date;
  readonly lastUsedAt: Date;

  private constructor(state: SessionState) {
    this.id = state.id;
    this.account = state.account;
    this.createdAt = state.createdAt;
    this.lastUsedAt = state.lastUsedAt;
  }

  static open(opening: { id: Fingerprint; account: Fingerprint; now: Date }): Session {
    const { id, account, now } = opening;
    return new Session({ id, account, createdAt: now, lastUsedAt: now });
  }

  static restore(state: SessionState): Session {
    return new Session(state);
  }

  isExpiredAt(now: Date): boolean {
    return this.lastUsedAt.getTime() <= lastUseThatExpiresAt(now).getTime();
  }

  isToBeRenewedAt(now: Date): boolean {
    return now.getTime() - this.lastUsedAt.getTime() >= RENEWAL_PERIOD_MS;
  }
}
