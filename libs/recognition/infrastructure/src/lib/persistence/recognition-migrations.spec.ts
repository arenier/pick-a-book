import { migrateDatabase } from '@pick-a-book/shared-sql-migrations';
import { Pool } from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

import { RECOGNITION_MIGRATIONS, testDatabaseUrl } from './drizzle/test-database.js';

/** Runs against the Postgres of docker-compose (CLAUDE.md: adapters meet the real technology). */
describe('the committed recognition migrations', () => {
  const pool = new Pool({ connectionString: testDatabaseUrl });

  afterAll(async () => {
    await pool.end();
  });

  it('create the uploads and shelf_scans tables', async () => {
    await migrateDatabase(pool, RECOGNITION_MIGRATIONS);

    const { rows } = await pool.query<{ table_name: string }>(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_name in ('uploads', 'shelf_scans')
       order by table_name`,
    );
    expect(rows.map((row) => row.table_name)).toStrictEqual(['shelf_scans', 'uploads']);
  });
});
