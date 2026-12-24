import {
  CatalogName,
  CatalogUnavailable,
  type BibliographicCatalogPort,
  type CatalogFormat,
  type CatalogPage,
  type CatalogQuery,
  type CatalogRecord,
  type CatalogRecordId,
  type CatalogUnavailableCause,
} from '@pick-a-book/bibliography-domain';
import { err, ok, unwrap, type Result } from '@pick-a-book/shared-result';

import { aborted } from './aborted.js';

/** The terms a script answers to; a script with no format answers both. */
export interface QueryTerms {
  readonly title?: string;
  readonly author?: string;
  readonly format?: CatalogFormat;
}

type Answer =
  | { readonly kind: 'records'; readonly records: readonly CatalogRecord[] }
  | { readonly kind: 'failure'; readonly cause: CatalogUnavailableCause }
  | { readonly kind: 'silence' };

type FullRecordAnswer = CatalogRecord | 'failure' | 'silence';

interface Script {
  readonly terms: QueryTerms;
  /** Answered in order; the last one keeps answering. */
  readonly answers: Answer[];
}

const matches = (terms: QueryTerms, query: CatalogQuery) =>
  terms.title === query.title &&
  terms.author === query.author &&
  (terms.format === undefined || terms.format === query.format);

/**
 * A catalogue whose answers a spec writes in advance, query by query: records, a failure with its
 * cause, or silence until the caller's deadline aborts the query. An unscripted query finds
 * nothing, as the real catalogue would.
 *
 * It answers on a later turn of the event loop, never at once, so that simultaneous queries are
 * really in flight together and `maxInFlight` measures the use case's limiter.
 */
export class ScriptedBibliographicCatalog implements BibliographicCatalogPort {
  readonly name: CatalogName;
  private readonly scripts: Script[] = [];
  private readonly asked: CatalogQuery[] = [];
  private readonly fullRecords = new Map<string, FullRecordAnswer[]>();
  /** The records asked whole, by identifier, in order. */
  readonly fullRecordsAsked: string[] = [];
  private inFlight = 0;
  private highestInFlight = 0;

  private readonly latencyMs: number;

  /** `latencyMs`: how long each answer takes, for the specs that measure a budget on fake timers. */
  constructor({ name = 'scripted', latencyMs = 0 }: { name?: string; latencyMs?: number } = {}) {
    this.name = unwrap(CatalogName.of(name));
    this.latencyMs = latencyMs;
  }

  answers(terms: QueryTerms, records: readonly CatalogRecord[]): this {
    return this.script(terms, { kind: 'records', records });
  }

  fails(terms: QueryTerms, cause: CatalogUnavailableCause): this {
    return this.script(terms, { kind: 'failure', cause });
  }

  /** Never answers: the query ends when the caller aborts it. */
  staysSilent(terms: QueryTerms): this {
    return this.script(terms, { kind: 'silence' });
  }

  /** Has this record whole. */
  holds(record: CatalogRecord): this {
    return this.scriptFull(record.id.value, record);
  }

  /** Fails once to give this record whole, then answers what is scripted next. */
  failsToHold(id: string): this {
    return this.scriptFull(id, 'failure');
  }

  /** Never answers for this record: the request ends when the caller aborts it. */
  neverHolds(id: string): this {
    return this.scriptFull(id, 'silence');
  }

  /** Every query received, in order. */
  get queries(): readonly CatalogQuery[] {
    return this.asked;
  }

  callsFor(terms: QueryTerms): number {
    return this.asked.filter((query) => matches(terms, query)).length;
  }

  /** The most queries that were in flight at once. */
  get maxInFlight(): number {
    return this.highestInFlight;
  }

  async search(
    query: CatalogQuery,
    signal: AbortSignal,
  ): Promise<Result<CatalogPage, CatalogUnavailable>> {
    this.asked.push(query);
    this.inFlight += 1;
    this.highestInFlight = Math.max(this.highestInFlight, this.inFlight);
    try {
      const answer = this.nextAnswer(query);
      if (answer.kind === 'silence') {
        await aborted(signal);
        return err(new CatalogUnavailable('unavailable'));
      }
      await delay(this.latencyMs);
      if (signal.aborted) {
        return err(new CatalogUnavailable('unavailable'));
      }
      return answer.kind === 'records'
        ? ok({ records: answer.records })
        : err(new CatalogUnavailable(answer.cause));
    } finally {
      this.inFlight -= 1;
    }
  }

  async findFull(
    id: CatalogRecordId,
    signal: AbortSignal,
  ): Promise<Result<CatalogRecord | undefined, CatalogUnavailable>> {
    this.fullRecordsAsked.push(id.value);
    const answers = this.fullRecords.get(id.value) ?? [];
    const answer = answers.length > 1 ? answers.shift() : answers.at(0);
    if (answer === 'silence') {
      await aborted(signal);
      return err(new CatalogUnavailable('unavailable'));
    }
    await delay(this.latencyMs);
    return answer === 'failure' ? err(new CatalogUnavailable('unavailable')) : ok(answer);
  }

  private scriptFull(id: string, answer: FullRecordAnswer): this {
    this.fullRecords.set(id, [...(this.fullRecords.get(id) ?? []), answer]);
    return this;
  }

  private script(terms: QueryTerms, answer: Answer): this {
    const existing = this.scripts.find(
      (script) =>
        script.terms.title === terms.title &&
        script.terms.author === terms.author &&
        script.terms.format === terms.format,
    );
    if (existing === undefined) {
      this.scripts.push({ terms, answers: [answer] });
    } else {
      existing.answers.push(answer);
    }
    return this;
  }

  private nextAnswer(query: CatalogQuery): Answer {
    const script = this.scripts.find((candidate) => matches(candidate.terms, query));
    if (script === undefined) {
      return { kind: 'records', records: [] };
    }
    const answer = script.answers.at(0);
    if (answer === undefined) {
      return { kind: 'records', records: [] };
    }
    if (script.answers.length > 1) {
      script.answers.shift();
    }
    return answer;
  }
}

async function delay(ms: number): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
