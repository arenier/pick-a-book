import type { BookReconciliation, CatalogRecord } from '@pick-a-book/bibliography-domain';

/**
 * A book as recognition detected it, handed over by the orchestrator. Its reading confidence is
 * not handed over: it never enters the verdict (ADR 0014).
 */
export interface DetectedBookInput {
  /** Its index in the scan's list of books: stable, since a completed scan never changes. */
  readonly position: number;
  readonly title: string;
  /** Absent when no author was read — never an empty string. */
  readonly author?: string;
}

/** A catalogue record, as much of it as the screen shows and cites (FR-023). */
export interface ReferenceDto {
  /** The record's ARK. */
  readonly recordId: string;
  readonly title: string;
  /** Main authors first, then secondary ones (illustrators, translators). */
  readonly authors: readonly string[];
}

/**
 * Where one detected book stands. No score, catalogue, cascade step nor cause of a « non
 * vérifié »: the screen has no use for them, and FR-018 keeps the score out.
 */
export type BookReconciliationDto = {
  readonly position: number;
  readonly read: { readonly title: string; readonly author?: string };
} & (
  | {
      readonly status: 'confirmed';
      readonly reference: ReferenceDto;
      readonly confirmedBy: 'automatic' | 'user';
      /** No author was read: the confirmation rests on the title alone (FR-022). */
      readonly titleOnly: boolean;
    }
  | { readonly status: 'ambiguous'; readonly candidates: readonly ReferenceDto[] }
  | { readonly status: 'not_found' }
  | { readonly status: 'not_verified' }
  /** Never searched yet: only a read of the kept state answers it. */
  | { readonly status: 'pending' }
);

export interface ShelfReconciliationDto {
  /** Every detected book, in shelf order. */
  readonly books: readonly BookReconciliationDto[];
}

export function toBookReconciliationDto(
  book: DetectedBookInput,
  reconciliation: BookReconciliation,
): BookReconciliationDto {
  const base = {
    position: book.position,
    read: { title: book.title, ...(book.author === undefined ? {} : { author: book.author }) },
  };
  const current = reconciliation.current();
  switch (current.status) {
    case 'pending':
    case 'not_verified':
    case 'not_found':
      return { ...base, status: current.status };
    case 'confirmed':
      return {
        ...base,
        status: 'confirmed',
        reference: toReferenceDto(current.retained.record),
        confirmedBy: current.by,
        titleOnly: current.attempt.read.author === undefined,
      };
    case 'ambiguous':
      return {
        ...base,
        status: 'ambiguous',
        candidates: current.candidates.map((candidate) => toReferenceDto(candidate.record)),
      };
    default: {
      const unhandled: never = current;
      return unhandled;
    }
  }
}

function toReferenceDto(record: CatalogRecord): ReferenceDto {
  return {
    recordId: record.id.value,
    title: record.title,
    authors: [
      ...record.authors.filter((author) => author.role === 'main'),
      ...record.authors.filter((author) => author.role === 'secondary'),
    ].map((author) => author.name),
  };
}
