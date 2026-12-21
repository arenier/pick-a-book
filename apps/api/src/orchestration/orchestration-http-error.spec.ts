import { InvalidValue } from '@pick-a-book/bibliography-domain';
import { ShelfScanNotFound } from '@pick-a-book/recognition-domain';
import { describe, expect, it } from 'vitest';

import { toHttpException } from './orchestration-http-error';
import { ShelfScanNotCompleted } from './shelf-scan-not-completed.error';

const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

// The failures of the reconciliation routes, said in HTTP (contracts/reconciliation-api.md
// §Correspondance): the orchestration's own, and those it lets through from each context.
describe('toHttpException', () => {
  it('says ShelfScanNotFound as 404, as recognition does', () => {
    const http = toHttpException(new ShelfScanNotFound(anId));

    expect(http.getStatus()).toBe(404);
    expect(http.getResponse()).toStrictEqual({
      statusCode: 404,
      message: `Shelf scan not found: ${anId}`,
      error: 'Not Found',
    });
  });

  it('says ShelfScanNotCompleted as 409 SCAN_NOT_COMPLETED', () => {
    const http = toHttpException(new ShelfScanNotCompleted(anId));

    expect(http.getStatus()).toBe(409);
    expect(http.getResponse()).toStrictEqual({
      statusCode: 409,
      message: `Shelf scan not completed: ${anId}`,
      error: 'Conflict',
      code: 'SCAN_NOT_COMPLETED',
    });
  });

  it('says an InvalidValue of bibliography as bibliography does', () => {
    const http = toHttpException(new InvalidValue('ReadBook: the title read cannot be empty'));

    expect(http.getStatus()).toBe(500);
  });
});
