import type { OneBookCommand } from '@pick-a-book/bibliography-application';
import { ok } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { GetShelfPhotoBookComplementUseCase } from './get-shelf-photo-book-complement.use-case';
import { aRecognitionThatKnows, aScan, SCAN_ID } from './testing/reconciliation-doubles';

const NONE = { kind: 'none' } as const;

/** Bibliography, answering the same for any book, and keeping what it was handed. */
class RecordingComplements {
  readonly handed: OneBookCommand[] = [];

  async execute(command: OneBookCommand) {
    this.handed.push(command);
    return ok(NONE);
  }
}

describe('GetShelfPhotoBookComplementUseCase', () => {
  it('asks the complement of one book among those of the scan', async () => {
    const bibliography = new RecordingComplements();
    const useCase = new GetShelfPhotoBookComplementUseCase(
      aRecognitionThatKnows(aScan('completed', [{ title: 'La Chute', confidence: 0.4 }])),
      bibliography,
    );

    const result = await useCase.execute({ id: SCAN_ID, position: 0 });

    expect(result).toStrictEqual(ok(NONE));
    expect(bibliography.handed).toStrictEqual([
      { scanRef: SCAN_ID, books: [{ position: 0, title: 'La Chute' }], position: 0 },
    ]);
  });

  it.each([
    ['an unknown scan', 'not-a-scan', aScan('completed', []), 'shelf-scan-not-found'],
    ['a scan not analysed yet', SCAN_ID, aScan('pending'), 'shelf-scan-not-completed'],
  ])('refuses %s, without asking bibliography', async (_case, id, scan, kind) => {
    const bibliography = new RecordingComplements();
    const useCase = new GetShelfPhotoBookComplementUseCase(
      aRecognitionThatKnows(scan),
      bibliography,
    );

    await expect(useCase.execute({ id, position: 0 })).resolves.toHaveProperty('error.kind', kind);
    expect(bibliography.handed).toStrictEqual([]);
  });
});
