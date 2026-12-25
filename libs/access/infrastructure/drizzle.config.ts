import { defineConfig } from 'drizzle-kit';

// Migrations are generated from the schema, never written by hand:
//   yarn db:generate
// They are applied by the API at boot, each context against its own journal table, so that the
// access journal never collides with recognition's
// (specs/005-authentication/data-model.md).
export default defineConfig({
  dialect: 'postgresql',
  // Paths are relative to the repository root, where `yarn db:generate` runs.
  schema: './libs/access/infrastructure/src/lib/drizzle/schema.ts',
  out: './libs/access/infrastructure/src/lib/drizzle/migrations',
  migrations: { table: '__drizzle_migrations_access' },
});
