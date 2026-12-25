import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Postgres schema of the access context (ADR 0017, ADR 0018,
 * specs/005-authentication/data-model.md §Stockage).
 *
 * The data of both tables is left out of the backup (`tools/db-backup`): a restored session would
 * open again a device closed since.
 */

/**
 * The devices that signed in: a handful of rows, read by their key alone. Neither column of hashes gives back
 * what it was made from.
 */
export const accessSessions = pgTable('access_sessions', {
  idHash: text('id_hash').primaryKey(),
  accountHash: text('account_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }).notNull(),
});

/**
 * The sign-ins under way. The three values are kept as they are: they are worth nothing without the
 * cookie, whose hash alone is here, and go away with their row, used once or expired.
 */
export const accessSignInAttempts = pgTable('access_sign_in_attempts', {
  idHash: text('id_hash').primaryKey(),
  state: text('state').notNull(),
  nonce: text('nonce').notNull(),
  codeVerifier: text('code_verifier').notNull(),
  returnTo: text('return_to').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
