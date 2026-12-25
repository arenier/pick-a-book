import type {
  DetectedBooksCommand,
  ShelfReconciliationDto,
} from '@pick-a-book/bibliography-application';
import type { ShelfScanDetailDto } from '@pick-a-book/recognition-application';
import { ShelfScanNotFound } from '@pick-a-book/recognition-domain';
import { err, ok } from '@pick-a-book/shared-result';

import type { ReadsShelfScan } from '../detected-books-of-scan';

/** A scan's id, as the recognition context hands it back. */
export const SCAN_ID = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

/** Recognition, reading one scan: the one it knows, or « not found » for any other id. */
export function aRecognitionThatKnows(detail: ShelfScanDetailDto): ReadsShelfScan {
  return {
    execute: async (command) =>
      command.id === detail.id ? ok(detail) : err(new ShelfScanNotFound(command.id)),
  };
}

/** A scan whose analysis ended as `outcome`, with the books it found when it completed. */
export function aScan(
  outcome: ShelfScanDetailDto['outcome'],
  books?: ShelfScanDetailDto['books'],
): ShelfScanDetailDto {
  return {
    id: SCAN_ID,
    createdAt: '2026-12-21T10:00:00.000Z',
    outcome,
    ...(books === undefined ? {} : { books }),
    hasThumbnail: false,
    analysing: false,
  };
}

const NO_BOOKS: ShelfReconciliationDto = { books: [] };

/** Bibliography, answering `answer` to whatever books it is handed, and keeping them. */
export class RecordingBibliography {
  readonly handed: DetectedBooksCommand[] = [];

  constructor(private readonly answer: ShelfReconciliationDto = NO_BOOKS) {}

  async execute(command: DetectedBooksCommand) {
    this.handed.push(command);
    return ok(this.answer);
  }
}
