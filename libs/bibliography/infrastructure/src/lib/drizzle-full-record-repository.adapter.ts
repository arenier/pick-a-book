import type {
  CatalogRecord,
  CatalogRecordId,
  FullRecordRepositoryPort,
} from '@pick-a-book/bibliography-domain';
import { eq, sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';

import { recordOfRaw } from './bnf/sru-response.js';
import { fullRecords } from './drizzle/schema.js';

/**
 * Keeps the full records in Postgres as the catalogue wrote them (ADR 0006), and reads them back
 * the way an answer of the catalogue is read. One that no longer reads is as good as unknown: it
 * is asked again, and replaced.
 */
export class DrizzleFullRecordRepositoryAdapter implements FullRecordRepositoryPort {
  private readonly db: NodePgDatabase;

  constructor(pool: Pool) {
    this.db = drizzle({ client: pool });
  }

  async find(id: CatalogRecordId): Promise<CatalogRecord | undefined> {
    const rows = await this.db
      .select({ raw: fullRecords.raw })
      .from(fullRecords)
      .where(eq(fullRecords.recordId, id.value));
    const row = rows.at(0);
    return row === undefined ? undefined : recordOfRaw(row.raw);
  }

  /** The race between two cards opened at once is closed by the primary key. */
  async save(record: CatalogRecord): Promise<void> {
    await this.db
      .insert(fullRecords)
      .values({ recordId: record.id.value, raw: record.raw })
      .onConflictDoUpdate({
        target: fullRecords.recordId,
        set: { raw: record.raw, fetchedAt: sql`now()` },
      });
  }
}
