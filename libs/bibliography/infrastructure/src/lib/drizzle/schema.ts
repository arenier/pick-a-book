import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Postgres schema of the bibliography context (ADR 0006, ADR 0014,
 * specs/003-bibliographic-reconciliation/data-model.md §Stockage).
 *
 * Attempts are rows, never a status updated in place: the history the error analysis needs (US5)
 * is the table itself. No foreign key reaches recognition's tables: a book is designated by its
 * scan id and position, an opaque reference across the context border (research.md §4).
 */

/** An author as stored in `reconciliation_candidates.authors` — plain JSON, read back by zod. */
export interface StoredRecordAuthor {
  readonly name: string;
  readonly role: 'main' | 'secondary';
  readonly authorityId?: string;
}

/** A record's context as stored in `reconciliation_candidates.context`. */
export interface StoredRecordContext {
  readonly series?: string;
  /** Absent from the rows written before the adapter told it. */
  readonly isSeriesFromTitle?: true;
  readonly volume?: number;
  readonly collection?: string;
  readonly publisher?: string;
}

export const reconciliationAttempts = pgTable(
  'reconciliation_attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    scanRef: uuid('scan_ref').notNull(),
    position: integer('position').notNull(),
    // A copy of what was read: the analysis stands on these tables alone.
    queryTitle: text('query_title').notNull(),
    queryAuthor: text('query_author'),
    catalog: text('catalog').notNull(),
    verdict: text('verdict').notNull(),
    cascadeStep: text('cascade_step'),
    // Double precision, not real: a score must read back as the value the domain computed.
    reconciliationScore: doublePrecision('reconciliation_score'),
    notVerifiedCause: text('not_verified_cause'),
    // An ambiguity that comes from a read segment no record explains (research.md §5.5).
    ambiguityPartial: boolean('ambiguity_partial').notNull().default(false),
    // The consultation date (ADR 0014), and the order a book's attempts are read back in.
    attemptedAt: timestamp('attempted_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('reconciliation_attempts_position_check', sql`${table.position} >= 0`),
    check(
      'reconciliation_attempts_verdict_check',
      sql`${table.verdict} in ('confirmed', 'ambiguous', 'not_found', 'not_verified')`,
    ),
    check(
      'reconciliation_attempts_cascade_step_check',
      sql`${table.cascadeStep} in ('title_and_author', 'author_only', 'title_only', 'segment')`,
    ),
    // A record retained says which step of the cascade found it.
    check(
      'reconciliation_attempts_step_when_retained_check',
      sql`${table.verdict} not in ('confirmed', 'ambiguous') or ${table.cascadeStep} is not null`,
    ),
    check(
      'reconciliation_attempts_score_range_check',
      sql`${table.reconciliationScore} between 0 and 1`,
    ),
    // Judged, it has a score; not verified, a cause — never both, never neither.
    check(
      'reconciliation_attempts_score_check',
      sql`(${table.reconciliationScore} is null) = (${table.verdict} = 'not_verified')`,
    ),
    check(
      'reconciliation_attempts_cause_check',
      sql`(${table.notVerifiedCause} is not null) = (${table.verdict} = 'not_verified')`,
    ),
    check(
      'reconciliation_attempts_cause_value_check',
      sql`${table.notVerifiedCause} in ('unavailable', 'timeout', 'invalid_response')`,
    ),
    check(
      'reconciliation_attempts_partial_check',
      sql`not ${table.ambiguityPartial} or ${table.verdict} = 'ambiguous'`,
    ),
    index('reconciliation_attempts_book_idx').on(table.scanRef, table.position),
    // At most one definitive attempt per book: two reconciliations of one scan at once cannot both
    // record one (research.md §3). Only the « non vérifié » ones may pile up.
    uniqueIndex('reconciliation_attempts_definitive_idx')
      .on(table.scanRef, table.position)
      .where(sql`${table.verdict} <> 'not_verified'`),
  ],
);

/** The records an attempt examined: the retained ones, and the best ones set aside (3 at most). */
export const reconciliationCandidates = pgTable(
  'reconciliation_candidates',
  {
    attemptId: uuid('attempt_id')
      .notNull()
      .references(() => reconciliationAttempts.id),
    rank: integer('rank').notNull(),
    recordId: text('record_id').notNull(),
    title: text('title').notNull(),
    titleComplement: text('title_complement'),
    authors: jsonb('authors').$type<StoredRecordAuthor[]>().notNull(),
    context: jsonb('context').$type<StoredRecordContext>().notNull(),
    // The record as received: enrichment (spec 004) starts from it instead of calling again.
    raw: text('raw').notNull(),
    format: text('format').notNull(),
    titleScore: doublePrecision('title_score').notNull(),
    authorScore: doublePrecision('author_score'),
    score: doublePrecision('score').notNull(),
    retained: boolean('retained').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.attemptId, table.rank] }),
    check('reconciliation_candidates_rank_check', sql`${table.rank} >= 1`),
    check(
      'reconciliation_candidates_format_check',
      sql`${table.format} in ('unimarc', 'dublin-core')`,
    ),
    check(
      'reconciliation_candidates_scores_check',
      sql`${table.titleScore} between 0 and 1 and ${table.score} between 0 and 1 and (${table.authorScore} is null or ${table.authorScore} between 0 and 1)`,
    ),
  ],
);

/** The user's word on an ambiguous attempt: added beside it, never written into it (FR-016). */
export const reconciliationDecisions = pgTable(
  'reconciliation_decisions',
  {
    // One decision per attempt.
    attemptId: uuid('attempt_id')
      .primaryKey()
      .references(() => reconciliationAttempts.id),
    kind: text('kind').notNull(),
    recordId: text('record_id'),
    decidedAt: timestamp('decided_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('reconciliation_decisions_kind_check', sql`${table.kind} in ('chosen', 'rejected')`),
    check(
      'reconciliation_decisions_record_check',
      sql`(${table.recordId} is not null) = (${table.kind} = 'chosen')`,
    ),
  ],
);

/**
 * The full records of the books confirmed on a light one (specs/004-bibliographic-enrichment),
 * as the catalogue wrote them, one row per ARK. The records a reconciliation kept in full stay
 * where they are, in `reconciliation_candidates`.
 */
export const fullRecords = pgTable('full_records', {
  recordId: text('record_id').primaryKey(),
  raw: text('raw').notNull(),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
});
