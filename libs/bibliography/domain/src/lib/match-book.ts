import type { AuthorityId } from './authority-id.js';
import { authorScore, nameScore, type RejectedForms } from './author-forms.js';
import type { CatalogRecord } from './catalog-record.js';
import {
  byScoreThenArk,
  groupByWork,
  haveSameMainAuthors,
  withoutSeriesAlone,
} from './group-by-work.js';
import type { AuthorityCheck, MatchOutcome, ScoredRecord } from './match-outcome.js';
import { MatchScore } from './match-score.js';
import type { MatchingSettings } from './matching-settings.js';
import type { ReadBook, TitleReading } from './read-book.js';
import { titleMatchOf, type TitleMatch } from './title-match.js';

/** Why a record whose title matched is not retained. */
type SetAside = 'volume' | 'author';

interface Assessment {
  readonly record: CatalogRecord;
  readonly titleScore: number;
  readonly authorScore: number | undefined;
  readonly score: number;
  readonly titleMatch: TitleMatch;
  readonly setAside: SetAside | undefined;
}

/**
 * The matching rule of ADR 0014 (specs/003-bibliographic-reconciliation/research.md §5.3–5.7):
 * which work of a page of records the reading designates. Pure: the cascade of queries and the
 * calls to the authorities belong to the application.
 *
 * `rejectedForms` holds the rejected forms the application obtained for the authorities a
 * previous call listed in `needsAuthorityCheck`; an authority found there is not asked again.
 */
export function matchBook(
  read: ReadBook,
  records: readonly CatalogRecord[],
  settings: MatchingSettings,
  rejectedForms: RejectedForms = new Map(),
): MatchOutcome {
  const { fields } = settings;
  const assessed = records.map((record) => assess(read, record, settings, rejectedForms));
  const matching = assessed.filter(
    (assessment) => assessment.titleMatch !== 'none' && assessment.setAside === undefined,
  );

  const reading = readingRules(read, matching, settings, rejectedForms);
  const works = groupByWork(
    withoutSeriesAlone(matching, read, settings),
    settings,
    reading.tellsApart,
  );
  const ranked = rankedWorks(works, reading);
  const best = ranked.at(0);
  const candidates =
    best === undefined
      ? []
      : ranked
          .filter((work) => work.score >= best.score - fields.margin)
          .slice(0, fields.maxCandidates)
          .map((work) => work.chosen);

  const retained = candidates.map((candidate, index) => scored(candidate, index + 1, true));
  const examined = assessed
    .filter((assessment) => !candidates.includes(assessment))
    .toSorted(byScoreThenArk)
    .slice(0, fields.maxExamined)
    .map((assessment, index) => scored(assessment, retained.length + index + 1, false));
  const needsAuthorityCheck = authoritiesToCheck(assessed, rejectedForms);
  const examination = { examined, needsAuthorityCheck };

  const first = retained.at(0);
  if (first === undefined) {
    return { verdict: 'not_found', ...examination };
  }
  const partial = candidates.some((candidate) => candidate.titleMatch === 'partial');
  if (retained.length === 1 && !partial) {
    return { verdict: 'confirmed', retained: first, ...examination };
  }
  return { verdict: 'ambiguous', candidates: retained, partial, ...examination };
}

function assess(
  read: ReadBook,
  record: CatalogRecord,
  settings: MatchingSettings,
  rejectedForms: RejectedForms,
): Assessment {
  const { titleThreshold, authorThreshold, titleWeight } = settings.fields;
  const { title, volume } = bestReading(read, record, titleThreshold);

  const authorRead = read.names.length > 0;
  const author = authorRead
    ? Math.max(0, ...read.names.map((name) => authorScore(name, record, rejectedForms)))
    : undefined;
  const score =
    author === undefined ? title.score : titleWeight * title.score + (1 - titleWeight) * author;

  return {
    record,
    titleScore: title.score,
    authorScore: author,
    score,
    titleMatch: title.match,
    setAside: setAsideBy(volume, record, author, authorThreshold),
  };
}

/**
 * How a record's title answers the reading, and the volume that leaves to compare. A number kept in
 * the title wins when it explains the whole reading, and « Percy Jackson - 2 » stays a volume. It
 * also stands in for a volume that finds no title, or that was only guessed and is not the
 * record's: a doubt is ambiguous, never « non trouvé » (FR-004).
 */
function bestReading(read: ReadBook, record: CatalogRecord, threshold: number) {
  const matchOf = (reading: TitleReading) => ({
    title: titleMatchOf(reading, record, threshold),
    volume: reading.volume,
  });
  const asVolume = matchOf(read);
  if (read.numberKept === undefined) {
    return asVolume;
  }
  const asTitle = matchOf(read.numberKept);
  const isVolumeRefuted = read.isVolumeGuessed && isAnotherVolume(read.volume, record);
  return asTitle.title.match === 'full' || asVolume.title.match === 'none' || isVolumeRefuted
    ? asTitle
    : asVolume;
}

/** Whether the record carries another volume than the one read; one with no number does not. */
function isAnotherVolume(volumeRead: number | undefined, record: CatalogRecord): boolean {
  const { volume } = record.context;
  return volumeRead !== undefined && volume !== undefined && volume !== volumeRead;
}

function setAsideBy(
  volumeRead: number | undefined,
  record: CatalogRecord,
  author: number | undefined,
  authorThreshold: number,
): SetAside | undefined {
  // Another volume than the one read (FR-019). A record with no number is no contradiction: its
  // title match is partial instead (`titleMatchOf`).
  if (isAnotherVolume(volumeRead, record)) {
    return 'volume';
  }
  if (author !== undefined && author < authorThreshold) {
    return 'author';
  }
  return undefined;
}

/**
 * A work, by the record that stands for it. Its score is its best record's (research.md §5.6),
 * whichever edition stands for it.
 */
interface RankedWork {
  readonly chosen: Assessment;
  readonly score: number;
}

/**
 * The best scored first; among equals, the original before its adaptations: a long series must not
 * push it out of the candidates.
 */
function rankedWorks(
  works: readonly (readonly Assessment[])[],
  reading: ReadingRules,
): RankedWork[] {
  const { namesMainAuthors } = reading;
  return works
    .map((work) => ({
      chosen: representative(work, reading),
      score: Math.max(...work.map((assessment) => assessment.score)),
    }))
    .toSorted(
      (left, right) =>
        right.score - left.score ||
        Number(namesMainAuthors(right.chosen)) - Number(namesMainAuthors(left.chosen)) ||
        byScoreThenArk(left.chosen, right.chosen),
    );
}

/**
 * The record that stands for a work (research.md §5.7): the one whose main authors are the ones
 * read — never an adaptation co-signed by an illustrator when the reading names the original —,
 * then the one that carries the volume read, then the best scored, then the edition that explains
 * the whole reading, then the smallest ARK. Never the order of the answer (FR-020).
 */
function representative(
  work: readonly Assessment[],
  { namesMainAuthors, carriesVolumeRead }: ReadingRules,
): Assessment {
  const [chosen] = work.toSorted(
    (left, right) =>
      Number(namesMainAuthors(right)) - Number(namesMainAuthors(left)) ||
      Number(carriesVolumeRead(right)) - Number(carriesVolumeRead(left)) ||
      right.score - left.score ||
      Number(right.titleMatch === 'full') - Number(left.titleMatch === 'full') ||
      byScoreThenArk(left, right),
  );
  return chosen;
}

/** What the reading says of a record beyond its score. */
interface ReadingRules {
  readonly namesMainAuthors: (assessment: Assessment) => boolean;
  readonly carriesVolumeRead: (assessment: Assessment) => boolean;
  /**
   * Whether two records numbered otherwise must both reach the user (research.md §5.6): an original
   * and its adaptation, unless the reading names the main authors of one alone — and not the number
   * of the other.
   */
  readonly tellsApart: (left: Assessment, right: Assessment) => boolean;
}

function readingRules(
  read: ReadBook,
  matching: readonly Assessment[],
  settings: MatchingSettings,
  rejectedForms: RejectedForms,
): ReadingRules {
  const namesMainAuthors = ({ record }: Assessment) =>
    areMainAuthorsRead(record, read, settings, rejectedForms);
  const carriesVolumeRead = ({ record }: Assessment) =>
    read.volume !== undefined && record.context.volume === read.volume;
  const isOriginalKnown = matching.some((assessment) => namesMainAuthors(assessment));
  return {
    namesMainAuthors,
    carriesVolumeRead,
    tellsApart: (left, right) => {
      if (left.record.context.volume === right.record.context.volume) {
        return false;
      }
      if (namesMainAuthors(left) !== namesMainAuthors(right)) {
        return carriesVolumeRead(left) !== carriesVolumeRead(right);
      }
      // Neither is the one the reading names, but another record is, and stands for their work.
      if (isOriginalKnown && !namesMainAuthors(left)) {
        return false;
      }
      return !haveSameMainAuthors(left.record, right.record, settings.fields.authorThreshold);
    },
  };
}

/** Whether the reading names every main author of a record, which has at least one. */
function areMainAuthorsRead(
  record: CatalogRecord,
  read: ReadBook,
  settings: MatchingSettings,
  rejectedForms: RejectedForms,
): boolean {
  const main = record.authors.filter((author) => author.role === 'main');
  return (
    main.length > 0 &&
    main.every((author) =>
      read.names.some(
        (name) => nameScore(name, author, rejectedForms) >= settings.fields.authorThreshold,
      ),
    )
  );
}

/** The authorities to ask about the records set aside by their author alone (research.md §5.4). */
function authoritiesToCheck(
  assessed: readonly Assessment[],
  rejectedForms: RejectedForms,
): AuthorityCheck[] {
  return assessed
    .filter((assessment) => assessment.titleMatch !== 'none' && assessment.setAside === 'author')
    .map((assessment) => ({
      record: assessment.record,
      authorities: assessment.record.authors
        .map((author) => author.authorityId)
        .filter((authority): authority is AuthorityId => authority !== undefined)
        .filter((authority) => !rejectedForms.has(authority.value)),
    }))
    .filter((check) => check.authorities.length > 0);
}

function scored(assessment: Assessment, rank: number, retained: boolean): ScoredRecord {
  const comparedAuthor =
    assessment.authorScore === undefined
      ? {}
      : { authorScore: MatchScore.computed(assessment.authorScore) };
  return {
    record: assessment.record,
    titleScore: MatchScore.computed(assessment.titleScore),
    ...comparedAuthor,
    score: MatchScore.computed(assessment.score),
    rank,
    retained,
  };
}
