import type { MigrationSource } from '@pick-a-book/shared-sql-migrations';
import { describe, expect, it } from 'vitest';

import { DatabaseModule, openDatabase } from './database.module';

/** A pool that records what happens to it, in place of a `pg` pool. */
class FakePool {
  ended = false;

  async end(): Promise<void> {
    this.ended = true;
  }
}

/** Records each migration run, in order; `failOn` names a journal table whose run rejects. */
function aMigrationRecorder(failOn?: string) {
  const runs: MigrationSource[] = [];
  const migrate = async (_pool: FakePool, source: MigrationSource): Promise<void> => {
    runs.push(source);
    if (source.migrationsTable === failOn) {
      throw new Error('migration failed');
    }
  };
  return { runs, migrate };
}

describe('openDatabase', () => {
  // Each context migrates against its own journal, recognition first: it owns the tables that
  // were there before bibliography (specs/003-bibliographic-reconciliation/research.md §8).
  it('migrates recognition, bibliography, then access, on the one pool it opens', async () => {
    const pool = new FakePool();
    const recorder = aMigrationRecorder();

    const opened = await openDatabase('postgresql://localhost/db', {
      createPool: () => pool,
      migrate: recorder.migrate,
    });

    expect(opened).toBe(pool);
    expect(recorder.runs.map((run) => run.migrationsTable)).toStrictEqual([
      '__drizzle_migrations',
      '__drizzle_migrations_bibliography',
      '__drizzle_migrations_access',
    ]);
    expect(
      recorder.runs.map((run) => run.migrationsFolder.split(/[\\/]/u).slice(-2).join('/')),
    ).toStrictEqual(['migrations/recognition', 'migrations/bibliography', 'migrations/access']);
  });

  // A boot that cannot migrate must not leave connections open behind its failure.
  it('closes the pool and stops when a migration fails', async () => {
    const pool = new FakePool();
    const recorder = aMigrationRecorder('__drizzle_migrations');

    await expect(
      openDatabase('postgresql://localhost/db', {
        createPool: () => pool,
        migrate: recorder.migrate,
      }),
    ).rejects.toThrow('migration failed');

    expect(recorder.runs).toHaveLength(1);
    expect(pool.ended).toBe(true);
  });
});

describe('DatabaseModule', () => {
  // Cloud Run stops an instance with SIGTERM: the Postgres pool is released, not dropped.
  it('closes the pool when the application shuts down', async () => {
    const pool = new FakePool();

    await new DatabaseModule(pool).onApplicationShutdown();

    expect(pool.ended).toBe(true);
  });
});
