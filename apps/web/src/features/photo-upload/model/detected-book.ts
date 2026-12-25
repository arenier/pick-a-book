/**
 * A book detected on the shelf, as `POST /shelf-photos/{id}/scan` returns it
 * (specs/001-photo-upload, contracts/scan-api.md).
 *
 * A local copy of the API contract, on purpose: `apps/web` may not import the `scope:api`
 * libs, where `DetectedBookDto` lives (research.md §5).
 */
export interface DetectedBook {
  /** Absent when the spine carried no readable author — never shown as an empty string. */
  readonly author: string | undefined;
  readonly title: string;
  /** Carried for fidelity to the contract; this feature does not display it. */
  readonly confidence: number;
}

/** A book of a response, as it travels (specs/001-photo-upload, contracts/scan-api.md). */
export interface WireBook {
  readonly author?: unknown;
  readonly title: string;
  readonly confidence: number;
}

/** Whether a parsed JSON value is a list of books: one malformed book refuses the whole. */
export function areWireBooks(value: unknown): value is readonly WireBook[] {
  return Array.isArray(value) && value.every((book: unknown) => isWireBook(book));
}

function isWireBook(value: unknown): value is WireBook {
  return (
    typeof value === 'object' &&
    value !== null &&
    'title' in value &&
    typeof value.title === 'string' &&
    'confidence' in value &&
    typeof value.confidence === 'number' &&
    (!('author' in value) || value.author === undefined || typeof value.author === 'string')
  );
}

export function toDetectedBook(book: WireBook): DetectedBook {
  return {
    author: typeof book.author === 'string' ? book.author : undefined,
    title: book.title,
    confidence: book.confidence,
  };
}
