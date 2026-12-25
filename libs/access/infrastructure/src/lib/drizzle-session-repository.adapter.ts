import {
  Fingerprint,
  lastUseThatExpiresAt,
  Session,
  type SessionRepositoryPort,
} from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { eq, lte } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';

import { accessSessions } from './drizzle/schema.js';

/** The open sessions in Postgres, by the fingerprint of what the device holds (ADR 0017). */
export class DrizzleSessionRepositoryAdapter implements SessionRepositoryPort {
  private readonly db: NodePgDatabase;

  constructor(pool: Pool) {
    this.db = drizzle({ client: pool });
  }

  async find(id: Fingerprint): Promise<Session | undefined> {
    const rows = await this.db
      .select()
      .from(accessSessions)
      .where(eq(accessSessions.idHash, id.value));
    const row = rows.at(0);
    return row === undefined
      ? undefined
      : Session.restore({
          id,
          account: unwrap(Fingerprint.of(row.accountHash)),
          createdAt: row.createdAt,
          lastUsedAt: row.lastUsedAt,
        });
  }

  async save(session: Session): Promise<void> {
    await this.db.insert(accessSessions).values({
      idHash: session.id.value,
      accountHash: session.account.value,
      createdAt: session.createdAt,
      lastUsedAt: session.lastUsedAt,
    });
  }

  /** An update, never an upsert: it finds no row to write once the session is closed. */
  async touch(id: Fingerprint, now: Date): Promise<void> {
    await this.db
      .update(accessSessions)
      .set({ lastUsedAt: now })
      .where(eq(accessSessions.idHash, id.value));
  }

  async delete(id: Fingerprint): Promise<void> {
    await this.db.delete(accessSessions).where(eq(accessSessions.idHash, id.value));
  }

  async deleteAll(): Promise<void> {
    await this.db.delete(accessSessions);
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.db
      .delete(accessSessions)
      .where(lte(accessSessions.lastUsedAt, lastUseThatExpiresAt(now)));
  }
}
