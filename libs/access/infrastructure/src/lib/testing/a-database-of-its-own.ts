import { migrateDatabase, type MigrationSource } from '@pick-a-book/shared-sql-migrations';
import { Pool } from 'pg';
import { afterAll, beforeAll } from 'vitest';

/** The Postgres of docker-compose by default; CI points DATABASE_URL at its own service. */
const testDatabaseUrl =
  process.env['DATABASE_URL'] ?? 'postgresql://pick_a_book:pick_a_book@localhost:5433/pick_a_book';

const ACCESS_MIGRATIONS = {
  migrationsFolder: new URL('../drizzle/migrations', import.meta.url).pathname,
  migrationsTable: '__drizzle_migrations_access',
} as const satisfies MigrationSource;

/** Runs one statement that no pool of the database itself could: creating it, dropping it. */
async function administer(statement: string): Promise<void> {
  const admin = new Pool({ connectionString: testDatabaseUrl, max: 1 });
  try {
    await admin.query(statement);
  } finally {
    await admin.end();
  }
}

/**
 * A pool on a migrated database of its own, for the specs of the calling `describe`. The other
 * contexts share one and keep apart by their ids; here « delete them all » is one of the promises,
 * and would empty the sessions of whoever develops on that database.
 */
export function aDatabaseOfItsOwn(): Pool {
  const name = `access_spec_${crypto.randomUUID().replaceAll('-', '')}`;
  const url = new URL(testDatabaseUrl);
  url.pathname = `/${name}`;
  const pool = new Pool({ connectionString: url.toString() });

  beforeAll(async () => {
    await administer(`create database ${name}`);
    await migrateDatabase(pool, ACCESS_MIGRATIONS);
  });

  afterAll(async () => {
    await pool.end();
    await administer(`drop database if exists ${name} with (force)`);
  });

  return pool;
}
