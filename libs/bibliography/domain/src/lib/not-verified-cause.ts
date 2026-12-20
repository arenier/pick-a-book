/**
 * Why the catalogue could not judge a book: it did not answer, it answered too late, or its answer
 * did not prove itself. Kept for the error analysis, never shown (FR-018).
 */
export const NOT_VERIFIED_CAUSES = ['unavailable', 'timeout', 'invalid_response'] as const;
export type NotVerifiedCause = (typeof NOT_VERIFIED_CAUSES)[number];

/** Reads a cause back from storage, where it is plain text. */
export function isNotVerifiedCause(value: unknown): value is NotVerifiedCause {
  return NOT_VERIFIED_CAUSES.some((cause) => cause === value);
}
