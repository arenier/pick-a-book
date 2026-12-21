import { ConflictException, type HttpException } from '@nestjs/common';

import { toHttpException as bibliographyHttpException } from '../bibliography/bibliography-http-error';
import { toHttpException as recognitionHttpException } from '../recognition/recognition-http-error';
import type { GetShelfPhotoReconciliationFailure } from './get-shelf-photo-reconciliation.use-case';
import type { ReconcileShelfPhotoFailure } from './reconcile-shelf-photo.use-case';

/** Every failure a reconciliation route can answer. */
export type OrchestrationError = ReconcileShelfPhotoFailure | GetShelfPhotoReconciliationFailure;

/**
 * Says the failures of the reconciliation routes in HTTP (contracts/reconciliation-api.md
 * §Correspondance):
 *
 * - `ShelfScanNotCompleted` → 409 `SCAN_NOT_COMPLETED`: the orchestration's own — the scan has no
 *   detected books to reconcile;
 * - a failure of a context → what that context's translator says, so that one error has one
 *   status whichever route lets it through (`ShelfScanNotFound` is the 404 of the detail too).
 *
 * The `switch` is exhaustive on `kind` (ADR 0013): a failure added to either use case without a
 * case here fails the build.
 */
export function toHttpException(error: OrchestrationError): HttpException {
  switch (error.kind) {
    case 'shelf-scan-not-completed': {
      return new ConflictException({
        statusCode: 409,
        message: error.message,
        error: 'Conflict',
        code: 'SCAN_NOT_COMPLETED',
      });
    }
    case 'shelf-scan-not-found': {
      return recognitionHttpException(error);
    }
    case 'invalid-value': {
      return bibliographyHttpException(error);
    }
    default: {
      // Reached only when a kind was added to `OrchestrationError` without a case above: the
      // assignment to `never` is what fails the build, not a runtime check.
      const unhandled: never = error;

      return unhandled;
    }
  }
}
