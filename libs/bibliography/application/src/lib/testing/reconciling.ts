import {
  CatalogRecord,
  MatchingSettings,
  type CatalogQuery,
  type RecordContext,
  type ReconciliationAttempt,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { afterEach, beforeEach, vi } from 'vitest';

import {
  InMemoryBookReconciliationRepository,
  ScriptedAuthorities,
  ScriptedBibliographicCatalog,
} from '../../testing/index.js';
import type { DetectedBookInput, ShelfReconciliationDto } from '../reconciliation.dto.js';
import { ReconcileDetectedBooksUseCase } from '../reconcile-detected-books.use-case.js';
import { MAX_CATALOG_REQUESTS, RequestSlots } from '../request-slots.js';
import { DEFAULT_RECONCILIATION_LIMITS, type ReconciliationLimits } from '../run-with-limits.js';
import { SCAN } from './attempt-fixtures.js';

/** An author of a record: a name, or a name with the authority record it points to. */
type Author = string | { readonly name: string; readonly authorityId: string };

/** A catalogue record whose main authors are `authors`. */
export function aCatalogRecord(
  id: string,
  title: string,
  authors: readonly Author[],
  context: RecordContext = {},
): CatalogRecord {
  return unwrap(
    CatalogRecord.of({
      id,
      title,
      authors: authors.map((author) =>
        typeof author === 'string'
          ? { name: author, role: 'main' }
          : { name: author.name, role: 'main', authorityId: author.authorityId },
      ),
      context,
      raw: `<record id="${id}"/>`,
      format: 'unimarc',
    }),
  );
}

/** The use case over doubles a spec scripts; what it does not give is empty. */
export function aReconciliation(
  parts: {
    catalog?: ScriptedBibliographicCatalog;
    authorities?: ScriptedAuthorities;
    repository?: InMemoryBookReconciliationRepository;
    limits?: ReconciliationLimits;
    slots?: RequestSlots;
  } = {},
) {
  const catalog = parts.catalog ?? new ScriptedBibliographicCatalog();
  const authorities = parts.authorities ?? new ScriptedAuthorities();
  const repository = parts.repository ?? new InMemoryBookReconciliationRepository();
  const useCase = new ReconcileDetectedBooksUseCase(
    catalog,
    authorities,
    repository,
    MatchingSettings.defaults(),
    parts.limits ?? DEFAULT_RECONCILIATION_LIMITS,
    parts.slots ?? new RequestSlots(MAX_CATALOG_REQUESTS),
  );
  return { useCase, catalog, authorities, repository };
}

/** Reconciles the books of the spec's scan, which are all valid. */
export async function reconcile(
  useCase: ReconcileDetectedBooksUseCase,
  books: readonly DetectedBookInput[],
): Promise<ShelfReconciliationDto> {
  return unwrap(await useCase.execute({ scanRef: SCAN, books }));
}

/** Fake timers for each spec of the calling `describe`, for the specs that measure time. */
export function onFakeTimers(): void {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
}

export const statusesOf = (reconciliation: ShelfReconciliationDto) =>
  reconciliation.books.map((book) => book.status);

/** A query as a tuple a spec reads at a glance: format, size, title, author. */
export const describeQuery = (query: CatalogQuery) =>
  [query.format, query.maxRecords, query.title ?? '', query.author ?? ''] as const;

export const queriesOf = (catalog: ScriptedBibliographicCatalog) =>
  catalog.queries.map(describeQuery);

/** What an attempt kept: its verdict, step, score and catalogue, or why it is « non vérifié ». */
export function summaryOf(attempt: ReconciliationAttempt) {
  const result = attempt.result;
  return result.kind === 'judged'
    ? {
        position: attempt.bookRef.position,
        verdict: result.outcome.verdict,
        step: result.step,
        score: result.score.value,
        catalog: attempt.catalog.value,
      }
    : { position: attempt.bookRef.position, notVerified: result.cause };
}

export const summariesOf = (repository: InMemoryBookReconciliationRepository) =>
  repository.attempts.map(summaryOf);

/** The records each judged attempt examined without retaining them: identifier and rank. */
export const examinedOf = (repository: InMemoryBookReconciliationRepository) =>
  repository.attempts.flatMap(({ result }) =>
    result.kind === 'judged'
      ? result.outcome.examined.map(({ record, rank }) => [record.id.value, rank])
      : [],
  );
