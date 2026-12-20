import { migrateDatabase } from '@pick-a-book/shared-sql-migrations';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { BIBLIOGRAPHY_MIGRATIONS, testDatabaseUrl } from './drizzle/test-database.js';

/**
 * The rules the bibliography schema holds by itself, not only through the adapter
 * (data-model.md §Stockage). Runs against the Postgres of docker-compose, on the committed
 * migrations; every case works on a fresh scan id, so runs never collide.
 */
describe('the reconciliation schema', () => {
  const pool = new Pool({ connectionString: testDatabaseUrl });

  beforeAll(async () => {
    await migrateDatabase(pool, BIBLIOGRAPHY_MIGRATIONS);
  });

  afterAll(async () => {
    await pool.end();
  });

  interface AttemptRow {
    readonly verdict: string;
    readonly cascadeStep?: string | null;
    readonly score?: number | null;
    readonly cause?: string | null;
    readonly partial?: boolean;
  }

  async function insertAttempt(row: AttemptRow, scanRef = crypto.randomUUID()): Promise<string> {
    const { rows } = await pool.query<{ id: string }>(
      `insert into reconciliation_attempts
         (scan_ref, position, query_title, catalog, verdict, cascade_step, reconciliation_score,
          not_verified_cause, ambiguity_partial)
       values ($1, 0, 'La Peste', 'bnf', $2, $3, $4, $5, $6) returning id`,
      [
        scanRef,
        row.verdict,
        row.cascadeStep ?? null,
        row.score ?? null,
        row.cause ?? null,
        row.partial ?? false,
      ],
    );
    return rows[0]?.id ?? '';
  }

  it.each([
    ['a confirmation', { verdict: 'confirmed', cascadeStep: 'title_only', score: 0.9 }],
    ['a book not found after the whole cascade', { verdict: 'not_found', score: 0 }],
    ['a catalogue that did not answer', { verdict: 'not_verified', cause: 'timeout' }],
  ])('keeps %s', async (_case, row) => {
    await expect(insertAttempt(row)).resolves.toMatch(/^[0-9a-f-]{36}$/u);
  });

  it.each([
    [
      'a confirmation with no step',
      { verdict: 'confirmed', score: 0.9 },
      'reconciliation_attempts_step_when_retained_check',
    ],
    [
      'a judged attempt with no score',
      { verdict: 'not_found' },
      'reconciliation_attempts_score_check',
    ],
    [
      'a « non vérifié » with a score',
      { verdict: 'not_verified', score: 0.5, cause: 'timeout' },
      'reconciliation_attempts_score_check',
    ],
    [
      'a « non vérifié » with no cause',
      { verdict: 'not_verified' },
      'reconciliation_attempts_cause_check',
    ],
    [
      'a partial match on anything but an ambiguity',
      { verdict: 'confirmed', cascadeStep: 'segment', score: 0.8, partial: true },
      'reconciliation_attempts_partial_check',
    ],
    [
      'a judged attempt with a cause',
      { verdict: 'not_found', score: 0, cause: 'timeout' },
      'reconciliation_attempts_cause_check',
    ],
  ])('refuses %s', async (_case, row, constraint) => {
    await expect(insertAttempt(row)).rejects.toThrow(new RegExp(constraint, 'u'));
  });

  // Two reconciliations of one scan at once: only one definitive attempt per book.
  it('refuses a second definitive attempt on a book, and lets « non vérifié » ones pile up', async () => {
    const scanRef = crypto.randomUUID();
    await insertAttempt({ verdict: 'not_verified', cause: 'unavailable' }, scanRef);
    await insertAttempt({ verdict: 'not_verified', cause: 'timeout' }, scanRef);
    await insertAttempt({ verdict: 'not_found', score: 0 }, scanRef);

    await expect(
      insertAttempt({ verdict: 'confirmed', cascadeStep: 'title_only', score: 0.9 }, scanRef),
    ).rejects.toThrow(/reconciliation_attempts_definitive_idx/u);
  });

  it.each([
    ['a choice with no record', 'chosen', null, 'reconciliation_decisions_record_check'],
    [
      'a rejection that names a record',
      'rejected',
      'ark:/1',
      'reconciliation_decisions_record_check',
    ],
  ])('refuses %s', async (_case, kind, recordId, constraint) => {
    const attemptId = await insertAttempt({
      verdict: 'ambiguous',
      cascadeStep: 'title_and_author',
      score: 0.4,
    });

    await expect(
      pool.query(
        'insert into reconciliation_decisions (attempt_id, kind, record_id) values ($1, $2, $3)',
        [attemptId, kind, recordId],
      ),
    ).rejects.toThrow(new RegExp(constraint, 'u'));
  });
});
