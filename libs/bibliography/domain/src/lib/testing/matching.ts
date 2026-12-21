import { unwrap } from '@pick-a-book/shared-result';

import type { RejectedForms } from '../author-forms.js';
import type { CatalogRecord } from '../catalog-record.js';
import { matchBook } from '../match-book.js';
import type { MatchOutcome, ScoredRecord } from '../match-outcome.js';
import { MatchingSettings } from '../matching-settings.js';
import { ReadBook } from '../read-book.js';

/** `matchBook` on a reading, with the settings of the study. */
export function match(
  title: string,
  author: string | undefined,
  records: readonly CatalogRecord[],
  rejectedForms?: RejectedForms,
): MatchOutcome {
  return matchBook(
    unwrap(ReadBook.of(title, author)),
    records,
    MatchingSettings.defaults(),
    rejectedForms,
  );
}

/** The verdict and the records it retains, by ARK, in rank order. */
export function verdictOf(outcome: MatchOutcome) {
  switch (outcome.verdict) {
    case 'confirmed':
      return { verdict: outcome.verdict, retained: [outcome.retained.record.id.value] };
    case 'ambiguous':
      return {
        verdict: outcome.verdict,
        retained: outcome.candidates.map((candidate) => candidate.record.id.value),
        partial: outcome.partial,
      };
    case 'not_found':
      return { verdict: outcome.verdict, retained: [] };
    default: {
      const unhandled: never = outcome;
      return unhandled;
    }
  }
}

/** The records an outcome retains: the confirmed one, or the candidates. */
export function retainedOf(outcome: MatchOutcome): readonly ScoredRecord[] {
  switch (outcome.verdict) {
    case 'confirmed':
      return [outcome.retained];
    case 'ambiguous':
      return outcome.candidates;
    case 'not_found':
      return [];
    default: {
      const unhandled: never = outcome;
      return unhandled;
    }
  }
}

/** The scores of a scored record, as plain numbers. */
export function scoresOf(scored: ScoredRecord | undefined) {
  return {
    title: scored?.titleScore.value,
    author: scored?.authorScore?.value,
    score: scored?.score.value,
  };
}
