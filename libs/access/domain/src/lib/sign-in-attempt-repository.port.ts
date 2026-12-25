import type { Fingerprint } from './fingerprint.js';
import type { Secret } from './secret.js';
import type { SignInAttempt } from './sign-in-attempt.js';

export const SIGN_IN_ATTEMPT_REPOSITORY_PORT = 'SignInAttemptRepositoryPort';

/** The sign-ins under way. A storage that is down rejects: no failure is expected here. */
export interface SignInAttemptRepositoryPort {
  save(attempt: SignInAttempt): Promise<void>;
  /**
   * Takes the attempt out, at once and for one caller alone: of two returns at the same time, one
   * gets it. An attempt whose `state` is another is left where it is, so that the return of another
   * tab, or one that another site made up, does not end the sign-in under way.
   *
   * It may have expired: whether it still counts is the domain's word.
   */
  consume(id: Fingerprint, state: Secret): Promise<SignInAttempt | undefined>;
  deleteAll(): Promise<void>;
  deleteExpired(now: Date): Promise<void>;
}
