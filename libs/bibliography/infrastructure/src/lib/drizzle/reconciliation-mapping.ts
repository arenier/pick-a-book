import {
  CatalogName,
  CatalogRecord,
  CatalogRecordId,
  MatchScore,
  ReadBook,
  ReconciliationScore,
  ShelfBookRef,
  isCascadeStep,
  isNotVerifiedCause,
  type AmbiguityDecision,
  type AttemptResult,
  type MatchOutcome,
  type ReconciliationAttempt,
  type ScoredRecord,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { z } from 'zod';

import type {
  reconciliationAttempts,
  reconciliationCandidates,
  reconciliationDecisions,
} from './schema.js';

type AttemptRow = typeof reconciliationAttempts.$inferSelect;
type NewAttemptRow = typeof reconciliationAttempts.$inferInsert;
type CandidateRow = typeof reconciliationCandidates.$inferSelect;
type NewCandidateRow = typeof reconciliationCandidates.$inferInsert;
type DecisionRow = typeof reconciliationDecisions.$inferSelect;

/**
 * The JSON columns, proven on the way back (adapters.md): a row written by an older revision, or
 * by hand, must not reach the domain unproven.
 */
const storedAuthors = z.array(
  z.object({
    name: z.string(),
    role: z.enum(['main', 'secondary']),
    authorityId: z.string().optional(),
  }),
);
const storedContext = z.object({
  series: z.string().optional(),
  isSeriesFromTitle: z.literal(true).optional(),
  volume: z.number().int().optional(),
  collection: z.string().optional(),
  publisher: z.string().optional(),
});
const storedFormat = z.enum(['unimarc', 'dublin-core']);

/** The records an attempt examined, in the order they are stored: retained first, by rank. */
export function scoredRecordsOf(result: AttemptResult): readonly ScoredRecord[] {
  if (result.kind === 'not_verified') {
    return [];
  }
  const outcome = result.outcome;
  switch (outcome.verdict) {
    case 'confirmed':
      return [outcome.retained, ...outcome.examined];
    case 'ambiguous':
      return [...outcome.candidates, ...outcome.examined];
    case 'not_found':
      return outcome.examined;
    default: {
      const unhandled: never = outcome;
      return unhandled;
    }
  }
}

export function toAttemptRow(attempt: ReconciliationAttempt): NewAttemptRow {
  const book = {
    scanRef: attempt.bookRef.scanRef,
    position: attempt.bookRef.position,
    queryTitle: attempt.read.title,
    queryAuthor: attempt.read.author ?? null,
    catalog: attempt.catalog.value,
  };
  const result = attempt.result;
  if (result.kind === 'not_verified') {
    return { ...book, verdict: 'not_verified', notVerifiedCause: result.cause };
  }
  return {
    ...book,
    verdict: result.outcome.verdict,
    cascadeStep: result.step,
    reconciliationScore: result.score.value,
    ambiguityPartial: result.outcome.verdict === 'ambiguous' && result.outcome.partial,
  };
}

export function toCandidateRow(attemptId: string, scored: ScoredRecord): NewCandidateRow {
  const record = scored.record;
  return {
    attemptId,
    rank: scored.rank,
    recordId: record.id.value,
    title: record.title,
    titleComplement: record.titleComplement ?? null,
    authors: record.authors.map((author) => ({
      name: author.name,
      role: author.role,
      ...(author.authorityId === undefined ? {} : { authorityId: author.authorityId.value }),
    })),
    context: record.context,
    raw: record.raw,
    format: record.format,
    titleScore: scored.titleScore.value,
    authorScore: scored.authorScore?.value ?? null,
    score: scored.score.value,
    retained: scored.retained,
  };
}

/**
 * Rebuilds an attempt from its row and its records' rows, ordered by rank. A row the domain
 * refuses is a broken invariant of the storage, not an expected failure: it throws (ADR 0013).
 */
export function toAttempt(
  row: AttemptRow,
  candidates: readonly CandidateRow[],
): ReconciliationAttempt {
  return {
    bookRef: unwrap(ShelfBookRef.of({ scanRef: row.scanRef, position: row.position })),
    read: unwrap(ReadBook.of(row.queryTitle, row.queryAuthor ?? undefined)),
    catalog: unwrap(CatalogName.of(row.catalog)),
    result: toResult(
      row,
      candidates.map((candidate) => toScoredRecord(candidate)),
    ),
  };
}

export function toDecision(row: DecisionRow): AmbiguityDecision {
  if (row.kind === 'rejected') {
    return { kind: 'rejected' };
  }
  if (row.kind === 'chosen' && row.recordId !== null) {
    return { kind: 'chosen', recordId: unwrap(CatalogRecordId.of(row.recordId)) };
  }
  throw new Error(`reconciliation_decisions: unreadable decision on attempt ${row.attemptId}`);
}

function toResult(row: AttemptRow, scored: readonly ScoredRecord[]): AttemptResult {
  if (row.verdict === 'not_verified') {
    if (!isNotVerifiedCause(row.notVerifiedCause)) {
      throw new Error(`reconciliation_attempts: unknown cause on attempt ${row.id}`);
    }
    return { kind: 'not_verified', cause: row.notVerifiedCause };
  }
  const step = row.cascadeStep;
  if (step !== null && !isCascadeStep(step)) {
    throw new Error(`reconciliation_attempts: unknown cascade step on attempt ${row.id}`);
  }
  return {
    kind: 'judged',
    outcome: toOutcome(row, scored),
    step,
    score: unwrap(ReconciliationScore.of(row.reconciliationScore ?? Number.NaN)),
  };
}

function toOutcome(row: AttemptRow, scored: readonly ScoredRecord[]): MatchOutcome {
  const retained = scored.filter((record) => record.retained);
  const examined = scored.filter((record) => !record.retained);
  // Which records the application still had to check against authorities is no fact about the
  // book: it is settled before an attempt is kept, so nothing of it is stored.
  const rest = { examined, needsAuthorityCheck: [] };
  const first = retained.at(0);

  if (row.verdict === 'confirmed' && first !== undefined && retained.length === 1) {
    return { ...rest, verdict: 'confirmed', retained: first };
  }
  if (row.verdict === 'ambiguous' && retained.length > 0) {
    return { ...rest, verdict: 'ambiguous', candidates: retained, partial: row.ambiguityPartial };
  }
  if (row.verdict === 'not_found' && retained.length === 0) {
    return { ...rest, verdict: 'not_found' };
  }
  throw new Error(`reconciliation_attempts: verdict and records disagree on attempt ${row.id}`);
}

function toScoredRecord(row: CandidateRow): ScoredRecord {
  const record = unwrap(
    CatalogRecord.of({
      id: row.recordId,
      title: row.title,
      ...(row.titleComplement === null ? {} : { titleComplement: row.titleComplement }),
      authors: storedAuthors.parse(row.authors),
      context: storedContext.parse(row.context),
      raw: row.raw,
      format: storedFormat.parse(row.format),
    }),
  );
  return {
    record,
    titleScore: unwrap(MatchScore.of(row.titleScore)),
    ...(row.authorScore === null ? {} : { authorScore: unwrap(MatchScore.of(row.authorScore)) }),
    score: unwrap(MatchScore.of(row.score)),
    rank: row.rank,
    retained: row.retained,
  };
}
