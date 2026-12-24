import {
  CatalogName,
  CatalogRecord,
  MatchScore,
  ReadBook,
  ReconciliationScore,
  ShelfBookRef,
  type AttemptResult,
  type ReconciliationAttempt,
  type ScoredRecord,
} from '@pick-a-book/bibliography-domain';
import { unwrap, type Result } from '@pick-a-book/shared-result';

/**
 * Builders for the specs of this lib: a reconciliation attempt in each verdict, filled with what
 * the scenario does not care about. Not exported: `apps/api` builds its own through the use cases.
 */

export const SCAN = '0b9f3c1e-6a4d-4d8e-9c1a-2f6e8b7d5a30';

export const aBookRef = (position = 0, scanRef = SCAN) =>
  unwrap(ShelfBookRef.of({ scanRef, position }));

export function aRecord(id: string, title = 'La peste', author = 'Camus, Albert'): CatalogRecord {
  return unwrap(
    CatalogRecord.of({
      id,
      title,
      authors: [{ name: author, role: 'main' }],
      context: {},
      raw: `<record id="${id}"/>`,
      format: 'unimarc',
    }),
  );
}

export function aScoredRecord(id: string, rank = 1): ScoredRecord {
  return {
    record: aRecord(id),
    titleScore: unwrap(MatchScore.of(1)),
    score: unwrap(MatchScore.of(1)),
    rank,
    retained: true,
  };
}

const none = { examined: [], needsAuthorityCheck: [] };

export const attemptResults = {
  confirmed: {
    kind: 'judged',
    outcome: { ...none, verdict: 'confirmed', retained: aScoredRecord('ark:/1') },
    step: 'title_and_author',
    score: unwrap(ReconciliationScore.of(1)),
  },
  ambiguous: {
    kind: 'judged',
    outcome: {
      ...none,
      verdict: 'ambiguous',
      candidates: [aScoredRecord('ark:/1', 1), aScoredRecord('ark:/2', 2)],
      partial: false,
    },
    step: 'title_only',
    score: unwrap(ReconciliationScore.of(0.45)),
  },
  not_found: {
    kind: 'judged',
    outcome: { ...none, verdict: 'not_found' },
    step: null,
    score: unwrap(ReconciliationScore.of(0)),
  },
  not_verified: { kind: 'not_verified', cause: 'unavailable' },
} satisfies Record<string, AttemptResult>;

const LIGHT_RECORD = unwrap(
  CatalogRecord.of({
    id: 'ark:/1',
    title: 'La peste',
    authors: [{ name: 'Camus, Albert', role: 'main' }],
    context: {},
    raw: '<dc/>',
    format: 'dublin-core',
  }),
);

/** A book confirmed on a light record, and the full one it may be completed with. */
export const aLightAttempt = {
  result: {
    ...attemptResults.confirmed,
    outcome: {
      ...attemptResults.confirmed.outcome,
      retained: { ...aScoredRecord('ark:/1'), record: LIGHT_RECORD },
    },
  } satisfies AttemptResult,
  fullRecord: aRecord('ark:/1'),
};

export function anAttempt(
  result: AttemptResult,
  bookRef = aBookRef(),
  read = unwrap(ReadBook.of('La Peste', 'Albert Camus')),
): ReconciliationAttempt {
  return {
    bookRef,
    read,
    catalog: unwrap(CatalogName.of('stub')),
    result,
  };
}

/** The kind of a result's error, or `ok`: one value to assert on, with no condition in the test. */
export function kindOf(result: Result<unknown, { readonly kind: string }>): string {
  return result.ok ? 'ok' : result.error.kind;
}
