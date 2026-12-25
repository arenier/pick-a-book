import {
  creationThatExpiresAt,
  type Fingerprint,
  type Secret,
  type SignInAttempt,
  type SignInAttemptRepositoryPort,
} from '@pick-a-book/access-domain';

/** The sign-ins under way in memory, with the real adapter's rule: each serves once. */
export class InMemorySignInAttemptRepository implements SignInAttemptRepositoryPort {
  readonly attempts = new Map<string, SignInAttempt>();

  async save(attempt: SignInAttempt): Promise<void> {
    this.attempts.set(attempt.id.value, attempt);
  }

  /** Read and taken out with nothing awaited in between: of two callers at once, one gets it. */
  async consume(id: Fingerprint, state: Secret): Promise<SignInAttempt | undefined> {
    const attempt = this.attempts.get(id.value);
    if (attempt === undefined || !attempt.state.equals(state)) {
      return undefined;
    }
    this.attempts.delete(id.value);
    return attempt;
  }

  async deleteAll(): Promise<void> {
    this.attempts.clear();
  }

  async deleteExpired(now: Date): Promise<void> {
    const limit = creationThatExpiresAt(now).getTime();
    for (const [id, attempt] of this.attempts) {
      if (attempt.createdAt.getTime() <= limit) {
        this.attempts.delete(id);
      }
    }
  }
}
