import type { Fingerprint } from './fingerprint.js';
import type { ReturnAddress } from './return-address.js';
import type { Secret } from './secret.js';

/** How long the user has to sign in with the provider (ADR 0017). */
export const SIGN_IN_ATTEMPT_LIFETIME_MS = 10 * 60 * 1000;

export interface SignInAttemptState {
  readonly id: Fingerprint;
  /** Ties the return to the browser that left: the provider hands it back as it is. */
  readonly state: Secret;
  /** Ties the proof of identity to this sign-in. */
  readonly nonce: Secret;
  /** Proves that who redeems the provider's code is who asked for it (PKCE). */
  readonly codeVerifier: Secret;
  readonly returnAddress: ReturnAddress;
  readonly createdAt: Date;
}

/** The latest creation that is expired at `now`: what a storage deletes, what `isExpiredAt` refuses. */
export function creationThatExpiresAt(now: Date): Date {
  return new Date(now.getTime() - SIGN_IN_ATTEMPT_LIFETIME_MS);
}

/**
 * A sign-in under way: what its return will have to prove. It gives access to nothing, and serves
 * once (`SignInAttemptRepositoryPort.consume`).
 */
export class SignInAttempt {
  readonly id: Fingerprint;
  readonly state: Secret;
  readonly nonce: Secret;
  readonly codeVerifier: Secret;
  readonly returnAddress: ReturnAddress;
  readonly createdAt: Date;

  private constructor(state: SignInAttemptState) {
    this.id = state.id;
    this.state = state.state;
    this.nonce = state.nonce;
    this.codeVerifier = state.codeVerifier;
    this.returnAddress = state.returnAddress;
    this.createdAt = state.createdAt;
  }

  static of(state: SignInAttemptState): SignInAttempt {
    return new SignInAttempt(state);
  }

  isExpiredAt(now: Date): boolean {
    return this.createdAt.getTime() <= creationThatExpiresAt(now).getTime();
  }
}
