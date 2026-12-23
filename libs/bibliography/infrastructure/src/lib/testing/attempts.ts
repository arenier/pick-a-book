import {
  CatalogName,
  CatalogRecord,
  MatchScore,
  ReadBook,
  ReconciliationScore,
  ShelfBookRef,
  type AttemptResult,
  type MatchOutcome,
  type RecordContext,
  type ReconciliationAttempt,
  type ScoredRecord,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';

const seriesFromTitle = { series: 'Folio', isSeriesFromTitle: true } as const;

/** A record as the BnF describes one, whole: every field must come back as it went in. */
function aScoredRecord(
  id: string,
  rank: number,
  retained: boolean,
  series: Pick<RecordContext, 'series' | 'isSeriesFromTitle'> = seriesFromTitle,
): ScoredRecord {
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
        context: { ...series, volume: 42, collection: 'Folio', publisher: 'Gallimard' },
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

const aDublinCoreRecord = unwrap(
  CatalogRecord.of({
    id: 'ark:/12148/cb1',
    title: 'La peste',
    authors: [{ name: 'Camus, Albert', role: 'main' }],
    context: { publisher: 'Gallimard' },
    raw: '<oai_dc:dc/>',
    format: 'dublin-core',
  }),
);

const none = { needsAuthorityCheck: [] };

const judged = (outcome: MatchOutcome, step: Extract<AttemptResult, { kind: 'judged' }>['step']) =>
  ({
    kind: 'judged',
    outcome,
    step,
    score: unwrap(ReconciliationScore.of(outcome.verdict === 'not_found' ? 0 : 0.8415)),
  }) satisfies AttemptResult;

export const results = {
  confirmed: judged(
    {
      ...none,
      verdict: 'confirmed',
      retained: aScoredRecord('ark:/12148/cb1', 1, true),
      // Linked to its series, or stored before the origin of the series was kept: no mark either way.
      examined: [aScoredRecord('ark:/12148/cb2', 2, false, { series: 'Folio' })],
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
  // One work answers a part of the reading only: nothing to choose between, all to confirm.
  ambiguous_with_one_candidate: judged(
    {
      ...none,
      verdict: 'ambiguous',
      candidates: [aScoredRecord('ark:/12148/cb1', 1, true)],
      partial: true,
      examined: [aScoredRecord('ark:/12148/cb3', 2, false)],
    },
    'title_only',
  ),
  // The author-only step reads Dublin Core, which carries no authority, series or volume.
  confirmed_by_the_author_alone: judged(
    {
      ...none,
      verdict: 'confirmed',
      retained: { ...aScoredRecord('ark:/12148/cb1', 1, true), record: aDublinCoreRecord },
      examined: [],
    },
    'author_only',
  ),
  not_found: judged(
    { ...none, verdict: 'not_found', examined: [aScoredRecord('ark:/12148/cb3', 1, false)] },
    null,
  ),
  not_verified: { kind: 'not_verified', cause: 'invalid_response' },
} satisfies Record<string, AttemptResult>;

export function anAttempt(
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
