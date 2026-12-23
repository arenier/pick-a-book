import { setTimeout as delay } from 'node:timers/promises';

import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { MIGRATION_LOCK_NAME, migrateDatabase } from './migrate-database.js';

/** The Postgres of docker-compose by default; CI points DATABASE_URL at its own service. */
const testDatabaseUrl =
  process.env['DATABASE_URL'] ?? 'postgresql://pick_a_book:pick_a_book@localhost:5433/pick_a_book';

/** Two migration folders of one table each, standing in for two bounded contexts. */
const alpha = {
  migrationsFolder: new URL('fixtures/alpha', import.meta.url).pathname,
  migrationsTable: '__drizzle_migrations_probe_alpha',
};
const beta = {
  migrationsFolder: new URL('fixtures/beta', import.meta.url).pathname,
  migrationsTable: '__drizzle_migrations_probe_beta',
};
/** A migration that records the state of the session that holds the lock while it runs. */
const lockHolder = {
  migrationsFolder: new URL('fixtures/lock-holder', import.meta.url).pathname,
  migrationsTable: '__drizzle_migrations_probe_lock_holder',
};

async function dropProbes(pool: Pool): Promise<void> {
  await pool.query(`
    drop table if exists sql_migrations_probe_alpha;
    drop table if exists sql_migrations_probe_beta;
    drop table if exists sql_migrations_probe_lock_holder;
    drop table if exists drizzle.__drizzle_migrations_probe_alpha;
    drop table if exists drizzle.__drizzle_migrations_probe_beta;
    drop table if exists drizzle.__drizzle_migrations_probe_lock_holder;
  `);
}

/**
 * A pool on the Postgres of docker-compose (adapters meet the real technology), with no probe
 * table before each spec of the calling `describe`, nor after them.
 */
function aProbedPool(): Pool {
  const pool = new Pool({ connectionString: testDatabaseUrl });

  beforeEach(async () => {
    await dropProbes(pool);
  });

  afterAll(async () => {
    await dropProbes(pool);
    await pool.end();
  });

  return pool;
}

async function probeTables(pool: Pool): Promise<string[]> {
  const { rows } = await pool.query<{ table_name: string }>(
    `select table_name from information_schema.tables
     where table_schema = 'public' and table_name like 'sql_migrations_probe_%'
     order by table_name`,
  );
  return rows.map((row) => row.table_name);
}

async function journalLength(pool: Pool, table: string): Promise<number> {
  const { rows } = await pool.query<{ count: number }>(
    `select count(*)::int as count from drizzle.${table}`,
  );
  return rows.at(0)?.count ?? 0;
}

/** Resolves once a session waits on an advisory lock: the causal anchor of a queued run. */
async function advisoryLockRequestQueued(pool: Pool): Promise<void> {
  const { rows } = await pool.query<{ waiting: number }>(
    `select count(*)::int as waiting from pg_locks where locktype = 'advisory' and not granted`,
  );
  if ((rows.at(0)?.waiting ?? 0) > 0) {
    return;
  }
  await delay(10);
  await advisoryLockRequestQueued(pool);
}

describe('migrateDatabase, the journals', () => {
  const pool = aProbedPool();

  // Each context keeps its own journal: sharing one, the second folder's first migration would
  // read as already applied by the first's.
  it('applies two folders one after the other, each tracked in its own table', async () => {
    await migrateDatabase(pool, alpha);
    await migrateDatabase(pool, beta);

    await expect(probeTables(pool)).resolves.toStrictEqual([
      'sql_migrations_probe_alpha',
      'sql_migrations_probe_beta',
    ]);
    await expect(journalLength(pool, alpha.migrationsTable)).resolves.toBe(1);
    await expect(journalLength(pool, beta.migrationsTable)).resolves.toBe(1);
  });

  // Every boot runs it: a second run must be a no-op, not a failure.
  it('can run again on an up-to-date database', async () => {
    await migrateDatabase(pool, alpha);

    await expect(migrateDatabase(pool, alpha)).resolves.toBeUndefined();
    await expect(journalLength(pool, alpha.migrationsTable)).resolves.toBe(1);
  });
});

describe('migrateDatabase, the lock', () => {
  const pool = aProbedPool();

  // Several instances may boot at once: they queue on the lock instead of racing.
  it('lets concurrent runs through one at a time', async () => {
    await expect(
      Promise.all([migrateDatabase(pool, alpha), migrateDatabase(pool, alpha)]),
    ).resolves.toStrictEqual([undefined, undefined]);
  });

  // Neon's PgBouncer keeps a server session for the length of a transaction only: a lock taken
  // outside one could be released on another session, and stay held for good.
  it('holds the lock by a transaction left open while the migrations run', async () => {
    await migrateDatabase(pool, lockHolder);

    const { rows } = await pool.query<{ state: string }>(
      'select state from sql_migrations_probe_lock_holder',
    );
    expect(rows).toStrictEqual([{ state: 'idle in transaction' }]);
  });

  // A failed run must not keep the next boot waiting.
  it('releases the lock when a migration fails', async () => {
    await pool.query('create table sql_migrations_probe_alpha (id integer)');

    await expect(migrateDatabase(pool, alpha)).rejects.toThrow('sql_migrations_probe_alpha');
    await expect(migrateDatabase(pool, beta)).resolves.toBeUndefined();
  });

  // One lock for every folder: two contexts never migrate at the same time, whatever their table.
  it('waits for the lock another session holds, whatever the folder', async () => {
    const holder = await pool.connect();
    try {
      await holder.query('select pg_advisory_lock(hashtext($1))', [MIGRATION_LOCK_NAME]);

      const run = migrateDatabase(pool, beta);
      await advisoryLockRequestQueued(pool);
      await expect(probeTables(pool)).resolves.toStrictEqual([]);

      await holder.query('select pg_advisory_unlock(hashtext($1))', [MIGRATION_LOCK_NAME]);
      await run;
      await expect(probeTables(pool)).resolves.toStrictEqual(['sql_migrations_probe_beta']);
    } finally {
      holder.release();
    }
  });
});
