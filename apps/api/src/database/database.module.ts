import { join } from 'node:path';

import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { migrateDatabase, type MigrationSource } from '@pick-a-book/shared-sql-migrations';
import { Pool } from 'pg';

import type { Environment } from '../config/environment';

/** The token of the one Postgres pool every context's adapters share (ADR 0006). */
export const DATABASE_POOL = 'DatabasePool';

/**
 * Where the build copies each context's committed migrations: next to the bundle
 * (`vite.config.mts`), so the image that runs the code also carries the schema it expects.
 */
const MIGRATIONS_ROOT = join(__dirname, 'migrations');

/**
 * The contexts' migrations, in the order they run. Recognition keeps Drizzle's default journal:
 * renaming it would replay its migrations on every existing database
 * (specs/003-bibliographic-reconciliation/research.md §8).
 */
const CONTEXT_MIGRATIONS: readonly MigrationSource[] = [
  {
    migrationsFolder: join(MIGRATIONS_ROOT, 'recognition'),
    migrationsTable: '__drizzle_migrations',
  },
  {
    migrationsFolder: join(MIGRATIONS_ROOT, 'bibliography'),
    migrationsTable: '__drizzle_migrations_bibliography',
  },
  {
    migrationsFolder: join(MIGRATIONS_ROOT, 'access'),
    migrationsTable: '__drizzle_migrations_access',
  },
];

interface ClosablePool {
  end(): Promise<void>;
}

/** How a pool is opened and migrated: `pg` and the shared migrator in production. */
export interface DatabaseWiring<P extends ClosablePool> {
  createPool(databaseUrl: string): P;
  migrate(pool: P, source: MigrationSource): Promise<void>;
}

const postgres: DatabaseWiring<Pool> = {
  createPool: (databaseUrl) => new Pool({ connectionString: databaseUrl }),
  migrate: migrateDatabase,
};

/**
 * Opens the pool and applies every context's migrations before anything is served: a revision
 * never answers a request against a schema it does not know. A failed migration closes the pool
 * and fails the boot.
 */
export async function openDatabase<P extends ClosablePool>(
  databaseUrl: string,
  wiring: DatabaseWiring<P>,
): Promise<P> {
  const pool = wiring.createPool(databaseUrl);
  try {
    for (const source of CONTEXT_MIGRATIONS) {
      // oxlint-disable-next-line no-await-in-loop -- the contexts migrate one after the other, in order
      await wiring.migrate(pool, source);
    }
  } catch (error) {
    await pool.end();
    throw error;
  }
  return pool;
}

/**
 * Holds the single Postgres pool of the API. Global, so that each context's module injects
 * `DATABASE_POOL` without importing this one; the pool is the only thing contexts share, and only
 * through their own adapters.
 */
@Global()
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE_POOL) private readonly pool: ClosablePool) {}

  /** Releases the pool when Cloud Run stops the instance (`enableShutdownHooks`). */
  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }

  static withEnvironment(environment: Pick<Environment, 'databaseUrl'>) {
    return {
      module: DatabaseModule,
      providers: [
        {
          provide: DATABASE_POOL,
          useFactory: async () => openDatabase(environment.databaseUrl, postgres),
        },
      ],
      exports: [DATABASE_POOL],
    };
  }
}
