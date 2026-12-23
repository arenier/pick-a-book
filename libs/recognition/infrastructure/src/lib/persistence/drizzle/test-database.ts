import type { MigrationSource } from '@pick-a-book/shared-sql-migrations';

/**
 * Test helpers shared by the specs that meet Postgres. Not exported from the lib: nothing
 * outside its own specs has a use for them.
 */

/** The Postgres of docker-compose by default; CI points DATABASE_URL at its own service. */
export const testDatabaseUrl =
  process.env['DATABASE_URL'] ?? 'postgresql://pick_a_book:pick_a_book@localhost:5433/pick_a_book';

/**
 * The committed migrations, journalled in Drizzle's default table: recognition migrated there
 * before bibliography had its own, and renaming it would replay them on every database.
 */
export const RECOGNITION_MIGRATIONS = {
  migrationsFolder: new URL('migrations', import.meta.url).pathname,
  migrationsTable: '__drizzle_migrations',
} as const satisfies MigrationSource;
