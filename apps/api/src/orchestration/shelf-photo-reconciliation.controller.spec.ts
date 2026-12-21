import { Logger } from '@nestjs/common';
import { InvalidValue } from '@pick-a-book/bibliography-domain';
import { err } from '@pick-a-book/shared-result';
import { describe, expect, it, vi } from 'vitest';

import { GetShelfPhotoReconciliationUseCase } from './get-shelf-photo-reconciliation.use-case';
import { ReconcileShelfPhotoUseCase } from './reconcile-shelf-photo.use-case';
import { ShelfPhotoReconciliationController } from './shelf-photo-reconciliation.controller';
import {
  aRecognitionThatKnows,
  aScan,
  RecordingBibliography,
  SCAN_ID,
} from './testing/reconciliation-doubles';

const LA_PESTE = {
  recordId: 'ark:/12148/cb00000000x',
  title: 'La peste',
  authors: ['Albert Camus'],
};

/** The controller over a completed scan of one book, and a bibliography that answers `answer`. */
function aController(answer: ConstructorParameters<typeof RecordingBibliography>[0]) {
  const recognition = aRecognitionThatKnows(
    aScan('completed', [{ title: 'La Pest', author: 'Albert Camus', confidence: 0.9 }]),
  );
  const bibliography = new RecordingBibliography(answer);
  return new ShelfPhotoReconciliationController(
    new ReconcileShelfPhotoUseCase(recognition, bibliography),
    new GetShelfPhotoReconciliationUseCase(recognition, bibliography),
  );
}

describe('ShelfPhotoReconciliationController', () => {
  it('answers the reconciliation of the scan', async () => {
    const controller = aController({
      books: [
        {
          position: 0,
          read: { title: 'La Pest', author: 'Albert Camus' },
          status: 'confirmed',
          reference: LA_PESTE,
          confirmedBy: 'automatic',
          titleOnly: false,
        },
      ],
    });

    await expect(controller.reconcile(SCAN_ID)).resolves.toStrictEqual({
      books: [
        {
          position: 0,
          read: { title: 'La Pest', author: 'Albert Camus' },
          status: 'confirmed',
          reference: LA_PESTE,
          confirmedBy: 'automatic',
          titleOnly: false,
        },
      ],
    });
  });
});

describe('ShelfPhotoReconciliationController, rebuilding its answer', () => {
  // controllers.md: a field the use case adds one day does not reach the client unannounced.
  it('rebuilds the answer field by field, so nothing the contract does not name leaks', async () => {
    const leaky = {
      books: [
        {
          position: 0,
          read: { title: 'La Pest', confidence: 0.9 },
          status: 'ambiguous' as const,
          candidates: [{ ...LA_PESTE, score: 0.91 }],
          score: 0.91,
        },
      ],
      catalog: 'bnf',
    };

    await expect(aController(leaky).read(SCAN_ID)).resolves.toStrictEqual({
      books: [
        {
          position: 0,
          read: { title: 'La Pest' },
          status: 'ambiguous',
          candidates: [LA_PESTE],
        },
      ],
    });
  });
});

describe('ShelfPhotoReconciliationController, for a book with no reference', () => {
  it.each(['not_found', 'not_verified', 'pending'] as const)(
    'answers a book %s with its reading alone',
    async (status) => {
      const controller = aController({
        books: [{ position: 0, read: { title: 'La Pest' }, status }],
      });

      await expect(controller.read(SCAN_ID)).resolves.toStrictEqual({
        books: [{ position: 0, read: { title: 'La Pest' }, status }],
      });
    },
  );
});

describe('ShelfPhotoReconciliationController says the failures in HTTP', () => {
  it('404, for an unknown scan', async () => {
    await expect(aController({ books: [] }).reconcile('not-a-scan')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('logs why bibliography refused the books, and answers a generic 500', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    const recognition = aRecognitionThatKnows(aScan('completed', []));
    const refusal = new InvalidValue('ReadBook: the title read cannot be empty');
    const controller = new ShelfPhotoReconciliationController(
      new ReconcileShelfPhotoUseCase(recognition, { execute: async () => err(refusal) }),
      new GetShelfPhotoReconciliationUseCase(recognition, new RecordingBibliography()),
    );

    await expect(controller.reconcile(SCAN_ID)).rejects.toMatchObject({ status: 500 });
    expect(logged).toHaveBeenCalledWith(refusal.message, refusal.stack);
    logged.mockRestore();
  });
});
