import { InvalidValue } from '@pick-a-book/bibliography-domain';
import { err } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { ReconcileShelfPhotoUseCase } from './reconcile-shelf-photo.use-case';
import { ShelfScanNotCompleted } from './shelf-scan-not-completed.error';
import {
  aRecognitionThatKnows,
  aScan,
  RecordingBibliography,
  SCAN_ID,
} from './testing/reconciliation-doubles';

describe('ReconcileShelfPhotoUseCase', () => {
  it('hands bibliography the books of the scan, by position, without their confidence', async () => {
    const bibliography = new RecordingBibliography();
    const useCase = new ReconcileShelfPhotoUseCase(
      aRecognitionThatKnows(
        aScan('completed', [
          { title: 'La Peste', author: 'Albert Camus', confidence: 0.9 },
          { title: 'La Chute', confidence: 0.4 },
        ]),
      ),
      bibliography,
    );

    await useCase.execute({ id: SCAN_ID });

    expect(bibliography.handed).toStrictEqual([
      {
        scanRef: SCAN_ID,
        books: [
          { position: 0, title: 'La Peste', author: 'Albert Camus' },
          { position: 1, title: 'La Chute' },
        ],
      },
    ]);
  });

  it('answers what bibliography answers', async () => {
    const answer = {
      books: [{ position: 0, read: { title: 'La Chute' }, status: 'not_found' as const }],
    };
    const useCase = new ReconcileShelfPhotoUseCase(
      aRecognitionThatKnows(aScan('completed', [{ title: 'La Chute', confidence: 0.4 }])),
      new RecordingBibliography(answer),
    );

    await expect(useCase.execute({ id: SCAN_ID })).resolves.toStrictEqual({
      ok: true,
      value: answer,
    });
  });
});

describe('ReconcileShelfPhotoUseCase, when bibliography refuses', () => {
  it('lets bibliography refuse books it cannot read', async () => {
    const refusal = new InvalidValue('ReadBook: the title read cannot be empty');
    const useCase = new ReconcileShelfPhotoUseCase(
      aRecognitionThatKnows(aScan('completed', [{ title: 'La Chute', confidence: 0.4 }])),
      { execute: async () => err(refusal) },
    );

    await expect(useCase.execute({ id: SCAN_ID })).resolves.toStrictEqual(err(refusal));
  });
});

describe('ReconcileShelfPhotoUseCase, for a scan with no books to reconcile', () => {
  it('passes an unknown scan through, and reconciles nothing', async () => {
    const bibliography = new RecordingBibliography();
    const useCase = new ReconcileShelfPhotoUseCase(
      aRecognitionThatKnows(aScan('completed', [])),
      bibliography,
    );

    const result = await useCase.execute({ id: 'not-a-scan' });

    expect(result.ok).toBe(false);
    expect(result).toHaveProperty('error.kind', 'shelf-scan-not-found');
    expect(bibliography.handed).toStrictEqual([]);
  });

  it.each(['pending', 'failed'] as const)(
    'refuses a scan whose analysis is %s, and reconciles nothing',
    async (outcome) => {
      const bibliography = new RecordingBibliography();
      const useCase = new ReconcileShelfPhotoUseCase(
        aRecognitionThatKnows(aScan(outcome)),
        bibliography,
      );

      const result = await useCase.execute({ id: SCAN_ID });

      expect(result).toStrictEqual(err(new ShelfScanNotCompleted(SCAN_ID)));
      expect(bibliography.handed).toStrictEqual([]);
    },
  );
});
