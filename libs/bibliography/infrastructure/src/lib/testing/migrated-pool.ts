import { migrateDatabase } from '@pick-a-book/shared-sql-migrations';
import { Pool } from 'pg';
import { afterAll, beforeAll } from 'vitest';

import { BIBLIOGRAPHY_MIGRATIONS, testDatabaseUrl } from '../drizzle/test-database.js';

/**
 * A pool on the Postgres of docker-compose, migrated before the specs of the calling `describe`
 * and closed after them.
 */
export function aMigratedPool(): Pool {
  const pool = new Pool({ connectionString: testDatabaseUrl });

  beforeAll(async () => {
    await migrateDatabase(pool, BIBLIOGRAPHY_MIGRATIONS);
  });

  afterAll(async () => {
    await pool.end();
  });

  return pool;
}

/** How many rows of `table` belong to the scan, through its attempts. */
export async function rowsOfScan(
  pool: Pool,
  table: 'reconciliation_attempts' | 'reconciliation_candidates',
  scanRef: string,
): Promise<number> {
  const query =
    table === 'reconciliation_attempts'
      ? 'select count(*)::int as count from reconciliation_attempts where scan_ref = $1'
      : `select count(*)::int as count from reconciliation_candidates c
           join reconciliation_attempts a on a.id = c.attempt_id where a.scan_ref = $1`;
  const { rows } = await pool.query<{ count: number }>(query, [scanRef]);
  return rows.at(0)?.count ?? 0;
}

/** The user's decision on the one attempt of a scan, as the storage keeps it. */
export async function decideOnScan(
  pool: Pool,
  scanRef: string,
  decision: { kind: 'chosen'; recordId: string } | { kind: 'rejected' },
): Promise<void> {
  await pool.query(
    `insert into reconciliation_decisions (attempt_id, kind, record_id)
     select id, $2, $3 from reconciliation_attempts where scan_ref = $1`,
    [scanRef, decision.kind, decision.kind === 'chosen' ? decision.recordId : null],
  );
}
