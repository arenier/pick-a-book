import type { MigrationSource } from '@pick-a-book/shared-sql-migrations';

/**
 * Test helpers shared by the specs that meet Postgres. Not exported from the lib: nothing
 * outside its own specs has a use for them.
 */

/** The Postgres of docker-compose by default; CI points DATABASE_URL at its own service. */
export const testDatabaseUrl =
  process.env['DATABASE_URL'] ?? 'postgresql://pick_a_book:pick_a_book@localhost:5433/pick_a_book';

/** The committed migrations, journalled apart from recognition's (research.md §8). */
export const BIBLIOGRAPHY_MIGRATIONS = {
  migrationsFolder: new URL('migrations', import.meta.url).pathname,
  migrationsTable: '__drizzle_migrations_bibliography',
} as const satisfies MigrationSource;
