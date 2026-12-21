import { describe, expect, it } from 'vitest';
import { err } from '@pick-a-book/shared-result';

import { GetShelfPhotoReconciliationUseCase } from './get-shelf-photo-reconciliation.use-case';
import { ShelfScanNotCompleted } from './shelf-scan-not-completed.error';
import {
  aRecognitionThatKnows,
  aScan,
  RecordingBibliography,
  SCAN_ID,
} from './testing/reconciliation-doubles';

describe('GetShelfPhotoReconciliationUseCase', () => {
  it('reads the kept state of the books of the scan', async () => {
    const answer = {
      books: [{ position: 0, read: { title: 'La Chute' }, status: 'pending' as const }],
    };
    const bibliography = new RecordingBibliography(answer);
    const useCase = new GetShelfPhotoReconciliationUseCase(
      aRecognitionThatKnows(aScan('completed', [{ title: 'La Chute', confidence: 0.4 }])),
      bibliography,
    );

    const result = await useCase.execute({ id: SCAN_ID });

    expect(result).toStrictEqual({ ok: true, value: answer });
    expect(bibliography.handed).toStrictEqual([
      { scanRef: SCAN_ID, books: [{ position: 0, title: 'La Chute' }] },
    ]);
  });

  it('passes an unknown scan through', async () => {
    const useCase = new GetShelfPhotoReconciliationUseCase(
      aRecognitionThatKnows(aScan('completed', [])),
      new RecordingBibliography(),
    );

    await expect(useCase.execute({ id: 'not-a-scan' })).resolves.toHaveProperty(
      'error.kind',
      'shelf-scan-not-found',
    );
  });

  it('refuses a scan whose analysis did not complete', async () => {
    const useCase = new GetShelfPhotoReconciliationUseCase(
      aRecognitionThatKnows(aScan('pending')),
      new RecordingBibliography(),
    );

    await expect(useCase.execute({ id: SCAN_ID })).resolves.toStrictEqual(
      err(new ShelfScanNotCompleted(SCAN_ID)),
    );
  });
});
