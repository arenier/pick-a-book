import { defineConfig } from 'drizzle-kit';

// Migrations are generated from the schema, never written by hand:
//   yarn db:generate
// They are applied by the API at boot, each context against its own journal table, so that the
// bibliography journal never collides with recognition's
// (specs/003-bibliographic-reconciliation/research.md §8).
export default defineConfig({
  dialect: 'postgresql',
  // Paths are relative to the repository root, where `yarn db:generate` runs.
  schema: './libs/bibliography/infrastructure/src/lib/drizzle/schema.ts',
  out: './libs/bibliography/infrastructure/src/lib/drizzle/migrations',
  migrations: { table: '__drizzle_migrations_bibliography' },
});
