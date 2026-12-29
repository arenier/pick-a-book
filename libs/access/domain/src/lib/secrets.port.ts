import type { AccountEmail } from './account-email.js';
import type { Fingerprint } from './fingerprint.js';
import type { Secret } from './secret.js';

export const SECRETS_PORT = 'SecretsPort';

/** Draws secrets, and takes the fingerprints that are kept in their place. */
export interface SecretsPort {
  generate(): Secret;
  fingerprint(secret: Secret): Fingerprint;
  /**
   * The fingerprint of an account under a session. An address can be guessed, so its own digest
   * would confirm a guess: the key is the secret of the session, which no storage holds.
   */
  accountFingerprint(sessionSecret: Secret, account: AccountEmail): Fingerprint;
}
