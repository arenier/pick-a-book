import {
  BookAlreadyReconciled,
  BookReconciliation,
  ShelfBookRef,
  type BookReconciliationRepositoryPort,
  type ReconciliationAttempt,
} from '@pick-a-book/bibliography-domain';
import { err, ok, unwrap, type Result } from '@pick-a-book/shared-result';
import { asc, eq, inArray } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';

import {
  scoredRecordsOf,
  toAttempt,
  toAttemptRow,
  toCandidateRow,
  toDecision,
} from './drizzle/reconciliation-mapping.js';
import {
  reconciliationAttempts,
  reconciliationCandidates,
  reconciliationDecisions,
} from './drizzle/schema.js';

/** The partial unique index that allows one definitive attempt per book (research.md §3). */
const DEFINITIVE_ATTEMPT_INDEX = 'reconciliation_attempts_definitive_idx';

const UNIQUE_VIOLATION = '23505';

/**
 * Keeps the reconciliations in Postgres (ADR 0006): one row per attempt, one per record it
 * examined, one per decision. The domain sees `BookReconciliation`; this adapter is the only
 * place that knows the three tables.
 */
export class DrizzleBookReconciliationRepositoryAdapter implements BookReconciliationRepositoryPort {
  private readonly db: NodePgDatabase;

  constructor(pool: Pool) {
    this.db = drizzle({ client: pool });
  }

  /** Three queries, one per table, whatever the number of books (performance.md). */
  async findByScan(scanRef: string): Promise<readonly BookReconciliation[]> {
    const attempts = await this.db
      .select()
      .from(reconciliationAttempts)
      .where(eq(reconciliationAttempts.scanRef, scanRef))
      .orderBy(
        asc(reconciliationAttempts.position),
        asc(reconciliationAttempts.attemptedAt),
        asc(reconciliationAttempts.id),
      );
    if (attempts.length === 0) {
      return [];
    }

    const attemptIds = attempts.map((attempt) => attempt.id);
    const candidates = await this.db
      .select()
      .from(reconciliationCandidates)
      .where(inArray(reconciliationCandidates.attemptId, attemptIds))
      .orderBy(asc(reconciliationCandidates.rank));
    const decisions = await this.db
      .select()
      .from(reconciliationDecisions)
      .where(inArray(reconciliationDecisions.attemptId, attemptIds));

    const byPosition = new Map<number, (typeof attempts)[number][]>();
    for (const attempt of attempts) {
      byPosition.set(attempt.position, [...(byPosition.get(attempt.position) ?? []), attempt]);
    }
    return [...byPosition.entries()].map(([position, rows]) => {
      const ids = new Set(rows.map((row) => row.id));
      const decision = decisions.find((row) => ids.has(row.attemptId));
      return BookReconciliation.rebuild({
        bookRef: unwrap(ShelfBookRef.of({ scanRef, position })),
        attempts: rows.map((row) =>
          toAttempt(
            row,
            candidates.filter((candidate) => candidate.attemptId === row.id),
          ),
        ),
        ...(decision === undefined ? {} : { decision: toDecision(decision) }),
      });
    });
  }

  /**
   * The attempt and every record it examined, in one short transaction with no network call
   * inside (transactions.md). The race between two reconciliations of a scan is closed by the
   * partial unique index, not by a read before the write.
   */
  async saveAttempt(attempt: ReconciliationAttempt): Promise<Result<void, BookAlreadyReconciled>> {
    try {
      await this.db.transaction(async (tx) => {
        const inserted = await tx
          .insert(reconciliationAttempts)
          .values(toAttemptRow(attempt))
          .returning({ id: reconciliationAttempts.id });
        const row = inserted.at(0);
        if (row === undefined) {
          throw new Error('Inserting a reconciliation attempt returned no row');
        }
        const records = scoredRecordsOf(attempt.result);
        if (records.length > 0) {
          await tx
            .insert(reconciliationCandidates)
            .values(records.map((record) => toCandidateRow(row.id, record)));
        }
      });
    } catch (error) {
      if (violatedUniqueConstraint(error) === DEFINITIVE_ATTEMPT_INDEX) {
        return err(new BookAlreadyReconciled());
      }
      throw error;
    }
    return ok();
  }
}

/**
 * The unique constraint a failed query violated, if that is why it failed. Drizzle wraps the
 * driver's error in its own, so the Postgres error is looked for down the `cause` chain.
 */
function violatedUniqueConstraint(error: unknown): string | undefined {
  let current = error;
  while (typeof current === 'object' && current !== null) {
    if (
      'code' in current &&
      current.code === UNIQUE_VIOLATION &&
      'constraint' in current &&
      typeof current.constraint === 'string'
    ) {
      return current.constraint;
    }
    current = 'cause' in current ? current.cause : undefined;
  }
  return undefined;
}
