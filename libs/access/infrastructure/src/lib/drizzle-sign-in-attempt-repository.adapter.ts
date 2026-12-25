import {
  creationThatExpiresAt,
  type Fingerprint,
  ReturnAddress,
  Secret,
  SignInAttempt,
  type SignInAttemptRepositoryPort,
} from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { and, eq, lte } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';

import { accessSignInAttempts } from './drizzle/schema.js';

/** The sign-ins under way in Postgres, each of which serves once (ADR 0017). */
export class DrizzleSignInAttemptRepositoryAdapter implements SignInAttemptRepositoryPort {
  private readonly db: NodePgDatabase;

  constructor(pool: Pool) {
    this.db = drizzle({ client: pool });
  }

  async save(attempt: SignInAttempt): Promise<void> {
    await this.db.insert(accessSignInAttempts).values({
      idHash: attempt.id.value,
      state: attempt.state.value,
      nonce: attempt.nonce.value,
      codeVerifier: attempt.codeVerifier.value,
      returnTo: attempt.returnAddress.value,
      createdAt: attempt.createdAt,
    });
  }

  /** One statement: read, then deleted, the row could be handed over twice. */
  async consume(id: Fingerprint, state: Secret): Promise<SignInAttempt | undefined> {
    const rows = await this.db
      .delete(accessSignInAttempts)
      .where(
        and(eq(accessSignInAttempts.idHash, id.value), eq(accessSignInAttempts.state, state.value)),
      )
      .returning();
    const row = rows.at(0);
    return row === undefined
      ? undefined
      : SignInAttempt.of({
          id,
          state,
          nonce: unwrap(Secret.of(row.nonce)),
          codeVerifier: unwrap(Secret.of(row.codeVerifier)),
          returnAddress: ReturnAddress.of(row.returnTo),
          createdAt: row.createdAt,
        });
  }

  async deleteAll(): Promise<void> {
    await this.db.delete(accessSignInAttempts);
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.db
      .delete(accessSignInAttempts)
      .where(lte(accessSignInAttempts.createdAt, creationThatExpiresAt(now)));
  }
}
