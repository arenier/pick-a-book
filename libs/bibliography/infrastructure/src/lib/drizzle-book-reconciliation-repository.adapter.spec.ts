import {
  CatalogName,
  CatalogRecord,
  MatchScore,
  ReadBook,
  ReconciliationScore,
  ShelfBookRef,
  type AttemptResult,
  type MatchOutcome,
  type ReconciliationAttempt,
  type ScoredRecord,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { migrateDatabase } from '@pick-a-book/shared-sql-migrations';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DrizzleBookReconciliationRepositoryAdapter } from './drizzle-book-reconciliation-repository.adapter.js';
import { BIBLIOGRAPHY_MIGRATIONS, testDatabaseUrl } from './drizzle/test-database.js';

/** A record as the BnF describes one, whole: every field must come back as it went in. */
function aScoredRecord(id: string, rank: number, retained: boolean): ScoredRecord {
  return {
    record: unwrap(
      CatalogRecord.of({
        id,
        title: 'La peste',
        titleComplement: 'roman',
        authors: [
          { name: 'Camus, Albert', role: 'main', authorityId: 'ark:/12148/cb11894767w' },
          { name: 'Tardi, Jacques', role: 'secondary' },
        ],
        context: { series: 'Folio', volume: 42, collection: 'Folio', publisher: 'Gallimard' },
        raw: `<record id="${id}"/>`,
        format: 'unimarc',
      }),
    ),
    titleScore: unwrap(MatchScore.of(0.95)),
    authorScore: unwrap(MatchScore.of(0.9)),
    score: unwrap(MatchScore.of(0.935)),
    rank,
    retained,
  };
}

const none = { needsAuthorityCheck: [] };

const judged = (outcome: MatchOutcome, step: Extract<AttemptResult, { kind: 'judged' }>['step']) =>
  ({
    kind: 'judged',
    outcome,
    step,
    score: unwrap(ReconciliationScore.of(outcome.verdict === 'not_found' ? 0 : 0.8415)),
  }) satisfies AttemptResult;

const results = {
  confirmed: judged(
    {
      ...none,
      verdict: 'confirmed',
      retained: aScoredRecord('ark:/12148/cb1', 1, true),
      examined: [aScoredRecord('ark:/12148/cb2', 2, false)],
    },
    'title_and_author',
  ),
  ambiguous: judged(
    {
      ...none,
      verdict: 'ambiguous',
      candidates: [
        aScoredRecord('ark:/12148/cb1', 1, true),
        aScoredRecord('ark:/12148/cb2', 2, true),
      ],
      partial: true,
      examined: [aScoredRecord('ark:/12148/cb3', 3, false)],
    },
    'segment',
  ),
  not_found: judged(
    { ...none, verdict: 'not_found', examined: [aScoredRecord('ark:/12148/cb3', 1, false)] },
    null,
  ),
  not_verified: { kind: 'not_verified', cause: 'invalid_response' },
} satisfies Record<string, AttemptResult>;

function anAttempt(
  result: AttemptResult,
  book: { scanRef: string; position?: number; author?: string },
): ReconciliationAttempt {
  return {
    bookRef: unwrap(ShelfBookRef.of({ scanRef: book.scanRef, position: book.position ?? 0 })),
    read: unwrap(ReadBook.of('La Peste (Folio)', book.author)),
    catalog: unwrap(CatalogName.of('bnf')),
    result,
  };
}

/** Runs against the Postgres of docker-compose; every case works on a fresh scan id. */
describe('DrizzleBookReconciliationRepositoryAdapter', () => {
  const pool = new Pool({ connectionString: testDatabaseUrl });
  const repository = new DrizzleBookReconciliationRepositoryAdapter(pool);

  beforeAll(async () => {
    await migrateDatabase(pool, BIBLIOGRAPHY_MIGRATIONS);
  });

  afterAll(async () => {
    await pool.end();
  });

  async function attemptRows(scanRef: string): Promise<number> {
    const { rows } = await pool.query<{ count: number }>(
      'select count(*)::int as count from reconciliation_attempts where scan_ref = $1',
      [scanRef],
    );
    return rows[0]?.count ?? 0;
  }

  it.each(Object.entries(results))(
    'keeps a %s attempt, records and all, and reads it back whole',
    async (_verdict, result) => {
      const scanRef = crypto.randomUUID();
      const attempt = anAttempt(result, { scanRef, author: 'Albert Camus' });

      const saved = await repository.saveAttempt(attempt);
      const [reconciliation] = await repository.findByScan(scanRef);

      expect(saved.ok).toBe(true);
      expect(reconciliation?.attempts).toStrictEqual([attempt]);
    },
  );

  it('reads a book read with no author as having none', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef }));

    const [reconciliation] = await repository.findByScan(scanRef);

    expect(reconciliation?.attempts[0]?.read.author).toBeUndefined();
  });

  it('reads the books of one scan only, in shelf order', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.not_found, { scanRef, position: 2 }));
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef, position: 0 }));
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef: crypto.randomUUID() }));

    const reconciliations = await repository.findByScan(scanRef);

    expect(reconciliations.map((reconciliation) => reconciliation.bookRef.position)).toStrictEqual([
      0, 2,
    ]);
  });

  it('reads nothing for a scan never reconciled', async () => {
    await expect(repository.findByScan(crypto.randomUUID())).resolves.toStrictEqual([]);
  });

  it('refuses a second definitive attempt on a book, and writes nothing for it', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef }));

    const second = await repository.saveAttempt(anAttempt(results.not_found, { scanRef }));

    expect(second.ok || second.error.kind).toBe('book-already-reconciled');
    expect(await attemptRows(scanRef)).toBe(1);
    const { rows } = await pool.query<{ count: number }>(
      `select count(*)::int as count from reconciliation_candidates c
         join reconciliation_attempts a on a.id = c.attempt_id where a.scan_ref = $1`,
      [scanRef],
    );
    expect(rows[0]?.count).toBe(2);
  });

  // Two reconciliations of the same scan at once (research.md §3): one wins, the other is told.
  it('lets one of two simultaneous definitive attempts through', async () => {
    const scanRef = crypto.randomUUID();

    const outcomes = await Promise.all([
      repository.saveAttempt(anAttempt(results.confirmed, { scanRef })),
      repository.saveAttempt(anAttempt(results.ambiguous, { scanRef })),
    ]);

    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(1);
    expect(await attemptRows(scanRef)).toBe(1);
  });

  it('accepts a definitive attempt after a catalogue that did not answer, in that order', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.not_verified, { scanRef }));

    const retry = await repository.saveAttempt(anAttempt(results.confirmed, { scanRef }));
    const [reconciliation] = await repository.findByScan(scanRef);

    expect(retry.ok).toBe(true);
    expect(reconciliation?.attempts.map((attempt) => attempt.result.kind)).toStrictEqual([
      'not_verified',
      'judged',
    ]);
  });
});
