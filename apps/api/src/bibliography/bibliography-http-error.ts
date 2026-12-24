import {
  BadRequestException,
  ConflictException,
  type HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type {
  BookNotAmbiguous,
  BookNotConfirmed,
  BookReconciliationNotFound,
  InvalidValue,
  UnknownCandidate,
} from '@pick-a-book/bibliography-domain';

/**
 * Every failure the bibliography context lets reach a route. `CatalogUnavailable` and
 * `BookAlreadyReconciled` are not here: the use case turns the first into « non vérifié » and
 * answers the second from the kept state (contracts/reconciliation-api.md §Correspondance).
 */
export type BibliographyError =
  | BookNotAmbiguous
  | BookNotConfirmed
  | BookReconciliationNotFound
  | InvalidValue
  | UnknownCandidate;

/**
 * Says the bibliography context's errors in HTTP, once for every route of the context
 * (contracts/reconciliation-api.md §Correspondance):
 *
 * - `BookReconciliationNotFound` → 404: no such book, or a book never reconciled;
 * - `BookNotAmbiguous` → 409 `BOOK_NOT_AMBIGUOUS`: the book is (or is no longer) ambiguous;
 * - `BookNotConfirmed` → 409 `BOOK_NOT_CONFIRMED`: only a confirmed book has details;
 * - `UnknownCandidate` → 400 `UNKNOWN_CANDIDATE`: the record chosen is not one of the candidates;
 * - `InvalidValue` → 500: the books come from recognition, which validates them by the same
 *   rules, so an invalid one is a drift between the two contexts and not the caller's mistake.
 *   The caller gets a generic message; the reason is for the log.
 *
 * The `switch` is exhaustive on `kind` (ADR 0013), like `recognition-http-error.ts`. A stable
 * `code` is added where the front must tell a refusal apart (ADR 0011: it never shows `message`).
 */
export function toHttpException(error: BibliographyError): HttpException {
  switch (error.kind) {
    case 'book-reconciliation-not-found': {
      return new NotFoundException(error.message);
    }
    case 'book-not-ambiguous': {
      return new ConflictException(coded(409, 'Conflict', error.message, 'BOOK_NOT_AMBIGUOUS'));
    }
    case 'book-not-confirmed': {
      return new ConflictException(coded(409, 'Conflict', error.message, 'BOOK_NOT_CONFIRMED'));
    }
    case 'unknown-candidate': {
      return new BadRequestException(coded(400, 'Bad Request', error.message, 'UNKNOWN_CANDIDATE'));
    }
    case 'invalid-value': {
      return new InternalServerErrorException('The detected books could not be reconciled');
    }
    default: {
      // Reached only when a kind was added to `BibliographyError` without a case above: the
      // assignment to `never` is what fails the build, not a runtime check.
      const unhandled: never = error;

      return unhandled;
    }
  }
}

/** The body of a response that carries a stable code next to Nest's usual three fields. */
function coded(statusCode: number, error: string, message: string, code: string) {
  return { statusCode, message, error, code };
}
