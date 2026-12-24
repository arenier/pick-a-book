/**
 * A local copy of the contract's book (specs/003-bibliographic-reconciliation,
 * contracts/reconciliation-api.md §1), on purpose: a slice owns the shape it reads, and the API's
 * DTO is not imported across the border (`fix-twins.md`, the contract is duplicated).
 */

/** A catalogue record, as the screen shows and cites it (FR-023). */
export interface Reference {
  /** The record's ARK. */
  readonly recordId: string;
  readonly title: string;
  /** Main authors first, as the catalogue writes them. */
  readonly authors: readonly string[];
}

/** What recognition read on the spine, unchanged (FR-013). */
export interface ReadBook {
  readonly title: string;
  readonly author?: string;
}

/** Where one book stands. `checking` is the screen's own: the answer has not come back yet. */
export type ReconciledBook = { readonly position: number; readonly read: ReadBook } & (
  | {
      readonly status: 'confirmed';
      readonly reference: Reference;
      readonly confirmedBy: 'automatic' | 'user';
      /** No author was read: the confirmation rests on the title alone (FR-022). */
      readonly titleOnly: boolean;
    }
  | { readonly status: 'ambiguous'; readonly candidates: readonly Reference[] }
  | { readonly status: 'not_found' }
  | { readonly status: 'not_verified' }
  | { readonly status: 'pending' }
  | { readonly status: 'checking' }
);

export type ConfirmedBook = Extract<ReconciledBook, { readonly status: 'confirmed' }>;

export type ReconciliationStatus = ReconciledBook['status'];

/** The most candidates an ambiguous book offers (FR-010: a phone screen). */
const MAX_CANDIDATES = 5;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function isReference(value: unknown): value is Reference {
  return (
    isRecord(value) &&
    typeof value['recordId'] === 'string' &&
    typeof value['title'] === 'string' &&
    Array.isArray(value['authors']) &&
    value['authors'].every((author: unknown) => typeof author === 'string')
  );
}

function isReadBook(value: unknown): value is ReadBook {
  return (
    isRecord(value) &&
    typeof value['title'] === 'string' &&
    (value['author'] === undefined || typeof value['author'] === 'string')
  );
}

/** Whether the fields a status carries are all there, and of their type. */
function hasFieldsOfStatus(value: Record<string, unknown>): boolean {
  switch (value['status']) {
    case 'confirmed': {
      return (
        isReference(value['reference']) &&
        (value['confirmedBy'] === 'automatic' || value['confirmedBy'] === 'user') &&
        typeof value['titleOnly'] === 'boolean'
      );
    }
    case 'ambiguous': {
      const candidates = value['candidates'];
      return (
        Array.isArray(candidates) &&
        candidates.length > 0 &&
        candidates.length <= MAX_CANDIDATES &&
        candidates.every((candidate: unknown) => isReference(candidate))
      );
    }
    case 'not_found':
    case 'not_verified':
    case 'pending': {
      return true;
    }
    default: {
      return false;
    }
  }
}

/** Whether a parsed JSON value is a book of the contract, with the fields of its status. */
function isWireBook(value: unknown): value is ReconciledBook {
  return (
    isRecord(value) &&
    typeof value['position'] === 'number' &&
    Number.isInteger(value['position']) &&
    isReadBook(value['read']) &&
    hasFieldsOfStatus(value)
  );
}

/**
 * Whether a parsed JSON value is the reconciliation of the contract. One malformed book refuses
 * the whole: trusted whole or not at all (`web-ports.md`).
 */
export function isWireReconciliation(
  value: unknown,
): value is { readonly books: readonly ReconciledBook[] } {
  return (
    isRecord(value) &&
    Array.isArray(value['books']) &&
    value['books'].every((book: unknown) => isWireBook(book))
  );
}

/** A book of the contract, rebuilt field by field: what the guard did not look at stays out. */
export function toReconciledBook(book: ReconciledBook): ReconciledBook {
  const read = {
    title: book.read.title,
    ...(book.read.author === undefined ? {} : { author: book.read.author }),
  };
  const base = { position: book.position, read };
  switch (book.status) {
    case 'confirmed': {
      return {
        ...base,
        status: 'confirmed',
        reference: toReference(book.reference),
        confirmedBy: book.confirmedBy,
        titleOnly: book.titleOnly,
      };
    }
    case 'ambiguous': {
      return {
        ...base,
        status: 'ambiguous',
        candidates: book.candidates.map((candidate) => toReference(candidate)),
      };
    }
    case 'not_found':
    case 'not_verified':
    case 'pending':
    case 'checking': {
      return { ...base, status: book.status };
    }
    default: {
      const unhandled: never = book;

      return unhandled;
    }
  }
}

function toReference(reference: Reference): Reference {
  return { recordId: reference.recordId, title: reference.title, authors: [...reference.authors] };
}
