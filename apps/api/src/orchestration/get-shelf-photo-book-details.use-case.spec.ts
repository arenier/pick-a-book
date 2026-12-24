import type { GetBookDetailsCommand } from '@pick-a-book/bibliography-application';
import { ok } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { GetShelfPhotoBookDetailsUseCase } from './get-shelf-photo-book-details.use-case';
import { aRecognitionThatKnows, aScan, SCAN_ID } from './testing/reconciliation-doubles';

const DETAILS = { isComplete: true, recordUrl: 'https://catalogue.test/ark:/1', edition: {} };

/** Bibliography, answering the same details for any book, and keeping what it was handed. */
class RecordingDetails {
  readonly handed: GetBookDetailsCommand[] = [];

  async execute(command: GetBookDetailsCommand) {
    this.handed.push(command);
    return ok(DETAILS);
  }
}

describe('GetShelfPhotoBookDetailsUseCase', () => {
  it('asks the details of one book among those of the scan', async () => {
    const bibliography = new RecordingDetails();
    const useCase = new GetShelfPhotoBookDetailsUseCase(
      aRecognitionThatKnows(aScan('completed', [{ title: 'La Chute', confidence: 0.4 }])),
      bibliography,
    );

    const result = await useCase.execute({ id: SCAN_ID, position: 0 });

    expect(result).toStrictEqual(ok(DETAILS));
    expect(bibliography.handed).toStrictEqual([
      { scanRef: SCAN_ID, books: [{ position: 0, title: 'La Chute' }], position: 0 },
    ]);
  });

  it.each([
    ['an unknown scan', 'not-a-scan', aScan('completed', []), 'shelf-scan-not-found'],
    ['a scan not analysed yet', SCAN_ID, aScan('pending'), 'shelf-scan-not-completed'],
  ])('refuses %s, without asking bibliography', async (_case, id, scan, kind) => {
    const bibliography = new RecordingDetails();
    const useCase = new GetShelfPhotoBookDetailsUseCase(aRecognitionThatKnows(scan), bibliography);

    await expect(useCase.execute({ id, position: 0 })).resolves.toHaveProperty('error.kind', kind);
    expect(bibliography.handed).toStrictEqual([]);
  });
});
