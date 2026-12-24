import {
  BookNotAmbiguous,
  BookNotConfirmed,
  BookReconciliationNotFound,
  InvalidValue,
  UnknownCandidate,
} from '@pick-a-book/bibliography-domain';
import { describe, expect, it } from 'vitest';

import { toHttpException } from './bibliography-http-error';

// The bibliography context's errors, said in HTTP (contracts/reconciliation-api.md
// §Correspondance). The compiler checks the switch is exhaustive; these check each status.
describe('toHttpException', () => {
  it('says BookReconciliationNotFound as 404', () => {
    const http = toHttpException(new BookReconciliationNotFound());

    expect(http.getStatus()).toBe(404);
    expect(http.getResponse()).toStrictEqual({
      statusCode: 404,
      message: 'No reconciliation is known for this book',
      error: 'Not Found',
    });
  });

  it('says BookNotAmbiguous as 409 BOOK_NOT_AMBIGUOUS', () => {
    const http = toHttpException(new BookNotAmbiguous());

    expect(http.getStatus()).toBe(409);
    expect(http.getResponse()).toStrictEqual({
      statusCode: 409,
      message: 'The book is not ambiguous',
      error: 'Conflict',
      code: 'BOOK_NOT_AMBIGUOUS',
    });
  });

  it('says BookNotConfirmed as 409 BOOK_NOT_CONFIRMED', () => {
    const http = toHttpException(new BookNotConfirmed());

    expect(http.getStatus()).toBe(409);
    expect(http.getResponse()).toStrictEqual({
      statusCode: 409,
      message: 'The book is not confirmed',
      error: 'Conflict',
      code: 'BOOK_NOT_CONFIRMED',
    });
  });

  it('says UnknownCandidate as 400 UNKNOWN_CANDIDATE', () => {
    const http = toHttpException(new UnknownCandidate('ark:/12148/cb00000000x'));

    expect(http.getStatus()).toBe(400);
    expect(http.getResponse()).toStrictEqual({
      statusCode: 400,
      message: 'The record ark:/12148/cb00000000x is not a candidate of this book',
      error: 'Bad Request',
      code: 'UNKNOWN_CANDIDATE',
    });
  });
});

describe('toHttpException, for a drift between the contexts', () => {
  // The books come from recognition, which validates them by the same rules: an invalid one is a
  // drift between the two contexts, never the caller's mistake, and its reason stays in the log.
  it('says InvalidValue as a generic 500', () => {
    const http = toHttpException(new InvalidValue('ReadBook: the title read cannot be empty'));

    expect(http.getStatus()).toBe(500);
    expect(http.getResponse()).toStrictEqual({
      statusCode: 500,
      message: 'The detected books could not be reconciled',
      error: 'Internal Server Error',
    });
  });
});
