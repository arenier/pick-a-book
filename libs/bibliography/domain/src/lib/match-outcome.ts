import type { AuthorityId } from './authority-id.js';
import type { CatalogRecord } from './catalog-record.js';
import type { MatchScore } from './match-score.js';

/** A record the matching rule examined, and how it scored against the reading. */
export interface ScoredRecord {
  readonly record: CatalogRecord;
  readonly titleScore: MatchScore;
  /** Absent when no author was read: there was nothing to compare. */
  readonly authorScore?: MatchScore;
  /** Title alone, or 0.7 × title + 0.3 × author (research.md §5.6). */
  readonly score: MatchScore;
  /** 1 for the best: the order of the candidates, never the order of the catalogue's answer. */
  readonly rank: number;
  /** A candidate, or the confirmed record. */
  readonly retained: boolean;
}

/**
 * A record set aside by its author only: the application asks the rejected forms of these
 * authorities before the record is truly discarded (research.md §5.4).
 */
export interface AuthorityCheck {
  readonly record: CatalogRecord;
  readonly authorities: readonly AuthorityId[];
}

interface Examination {
  /** The best records examined and not retained, 3 at most, kept for the error analysis. */
  readonly examined: readonly ScoredRecord[];
  readonly needsAuthorityCheck: readonly AuthorityCheck[];
}

/** What `matchBook` concludes from a page of records. */
export type MatchOutcome =
  | (Examination & {
      readonly verdict: 'confirmed';
      /** The representative record of the one work (research.md §5.7). */
      readonly retained: ScoredRecord;
    })
  | (Examination & {
      readonly verdict: 'ambiguous';
      /**
       * 1 to 5 records, one per work, ranked 1..n — a single one when a partial match is all
       * that answers the reading (research.md §5.6).
       */
      readonly candidates: readonly ScoredRecord[];
      /** True when the ambiguity comes from a read segment no record explains (research.md §5.5). */
      readonly partial: boolean;
    })
  | (Examination & { readonly verdict: 'not_found' });
