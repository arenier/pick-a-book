import {
  bestExamined,
  CatalogQuery,
  matchBook,
  reconciliationScore,
  type AttemptResult,
  type AuthorityId,
  type AuthorityPort,
  type BibliographicCatalogPort,
  type CascadeStep,
  type CatalogRecord,
  type MatchingSettings,
  type MatchOutcome,
  type NotVerifiedCause,
  type ReadBook,
} from '@pick-a-book/bibliography-domain';

import type { RequestLimiter } from './run-with-limits.js';

interface Step {
  readonly step: CascadeStep;
  readonly query: CatalogQuery;
}

/** The sizes and formats of research.md §6: many light records for the author alone. */
const FULL_PAGE = { maxRecords: 20, format: 'full' } as const;
const AUTHOR_PAGE = { maxRecords: 100, format: 'light' } as const;

/**
 * The cascade of queries for one shelf (ADR 0014, research.md §5): from the most precise query to
 * the broadest, stopped at the first step the domain judges. Every request goes through the
 * shelf's limiter; the rejected forms of an authority are asked once for the whole shelf.
 */
export class ReconciliationCascade {
  private readonly knownForms = new Map<string, readonly string[]>();
  /** The authorities asked in vain, and why: what they would have said stays unknown. */
  private readonly silentAuthorities = new Map<string, NotVerifiedCause>();
  private readonly askedForms = new Map<string, Promise<void>>();

  constructor(
    private readonly catalog: BibliographicCatalogPort,
    private readonly authorities: AuthorityPort,
    private readonly settings: MatchingSettings,
    private readonly limiter: RequestLimiter,
  ) {}

  async judge(read: ReadBook): Promise<AttemptResult> {
    return this.fromStep(read, stepsFor(read), 0);
  }

  private async fromStep(
    read: ReadBook,
    steps: readonly Step[],
    index: number,
    lastOutcome?: MatchOutcome,
  ): Promise<AttemptResult> {
    const current = steps.at(index);
    if (current === undefined) {
      return this.foundNowhere(lastOutcome ?? matchBook(read, [], this.settings));
    }

    const page = await this.limiter.run(async (signal) =>
      this.catalog.search(current.query, signal),
    );
    switch (page.kind) {
      case 'timed_out':
        return { kind: 'not_verified', cause: 'timeout' };
      case 'failed':
        // A step missed could be the one that finds the book: never « non trouvé » (FR-008).
        return { kind: 'not_verified', cause: page.cause };
      case 'ok':
        break;
      default: {
        const unhandled: never = page;
        return unhandled;
      }
    }

    const outcome = await this.matched(read, page.value.records);
    if (outcome.verdict === 'not_found') {
      const examined = [...(lastOutcome?.examined ?? []), ...outcome.examined];
      return this.fromStep(read, steps, index + 1, {
        ...outcome,
        examined: bestExamined(examined, this.settings),
        needsAuthorityCheck: [
          ...(lastOutcome?.needsAuthorityCheck ?? []),
          ...outcome.needsAuthorityCheck,
        ],
      });
    }
    return {
      kind: 'judged',
      outcome,
      step: current.step,
      score: this.scoreOf(outcome, current.step),
    };
  }

  /** What a cascade that found nothing proves about the book. */
  private foundNowhere(outcome: MatchOutcome): AttemptResult {
    const cause = this.causeOfSilence(outcome);
    if (cause !== undefined) {
      // The authority that did not answer could have found the book: never « non trouvé » (FR-008).
      return { kind: 'not_verified', cause };
    }
    return { kind: 'judged', outcome, step: null, score: this.scoreOf(outcome, null) };
  }

  /** The verdict on a page, once the authorities of the records set aside by author are known. */
  private async matched(read: ReadBook, records: readonly CatalogRecord[]): Promise<MatchOutcome> {
    const outcome = matchBook(read, records, this.settings, this.knownForms);
    const authorities = outcome.needsAuthorityCheck.flatMap((check) => check.authorities);
    if (authorities.length === 0) {
      return outcome;
    }
    await Promise.all(authorities.map(async (authority) => this.askForms(authority)));
    return matchBook(read, records, this.settings, this.knownForms);
  }

  private async askForms(authority: AuthorityId): Promise<void> {
    const asked = this.askedForms.get(authority.value);
    if (asked !== undefined) {
      return asked;
    }
    const asking = this.rememberForms(authority);
    this.askedForms.set(authority.value, asking);
    return asking;
  }

  private async rememberForms(authority: AuthorityId): Promise<void> {
    const answer = await this.limiter.run(async (signal) =>
      this.authorities.rejectedForms(authority, signal),
    );
    switch (answer.kind) {
      case 'ok':
        this.knownForms.set(authority.value, answer.value);
        return;
      case 'failed':
        this.silentAuthorities.set(authority.value, answer.cause);
        return;
      case 'timed_out':
        this.silentAuthorities.set(authority.value, 'timeout');
        return;
      default: {
        const unhandled: never = answer;
        return unhandled;
      }
    }
  }

  /** Why an authority the outcome still needs did not answer; `undefined` when it needs none. */
  private causeOfSilence(outcome: MatchOutcome): NotVerifiedCause | undefined {
    return outcome.needsAuthorityCheck
      .flatMap((check) => check.authorities)
      .map((authority) => this.silentAuthorities.get(authority.value))
      .find((cause) => cause !== undefined);
  }

  private scoreOf(outcome: MatchOutcome, step: CascadeStep | null) {
    return reconciliationScore(outcome, step, this.settings);
  }
}

/**
 * The steps for a reading: title and author, then the author alone, only when an author was read;
 * the title alone; then each segment of a title that has several. The first person named stands
 * for the author: the catalogue finds no record by « Pennac - Ferrandez ».
 *
 * A step that asks a title may ask it twice (`titlesToAsk`).
 */
function stepsFor(read: ReadBook): Step[] {
  const author = read.names.at(0);
  const titles = titlesToAsk(read);
  const wanted: { step: CascadeStep; fields: Parameters<typeof CatalogQuery.of>[0] }[] = [
    ...(author === undefined
      ? []
      : [
          ...titles.map((title) => ({
            step: 'title_and_author' as const,
            fields: { title, author, ...FULL_PAGE },
          })),
          { step: 'author_only' as const, fields: { author, ...AUTHOR_PAGE } },
        ]),
    ...titles.map((title) => ({ step: 'title_only' as const, fields: { title, ...FULL_PAGE } })),
    ...segmentsToAsk(read).map((segment) => ({
      step: 'segment' as const,
      fields: { title: segment, ...FULL_PAGE },
    })),
  ];
  return wanted.flatMap(({ step, fields }) => {
    const query = CatalogQuery.of(fields);
    return query.ok ? [{ step, query: query.value }] : [];
  });
}

/**
 * The title to ask, its mentions left out. A number that only may be a volume is asked with the
 * title first: the catalogue indexes both, and « Charly 9 » would be lost among the « Charly ».
 */
function titlesToAsk(read: ReadBook): readonly string[] {
  const asWritten = read.isVolumeGuessed ? (read.numberKept?.segments ?? []) : [];
  return [...(asWritten.length > 0 ? [asWritten.join(' ')] : []), read.titleWithoutMentions];
}

/**
 * The segments worth a request of their own, once the title found nothing. A number that opens the
 * title may be the title itself: « 1984 - Folio » was asked as « Folio ».
 */
function segmentsToAsk(read: ReadBook): readonly string[] {
  const [first = ''] = read.numberKept?.segments ?? [];
  const opening = /^\d+$/u.test(first) ? [first] : [];
  return [...opening, ...(read.segments.length > 1 ? read.segments : [])];
}
