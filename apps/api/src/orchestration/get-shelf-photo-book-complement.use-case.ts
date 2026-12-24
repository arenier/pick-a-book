import type {
  BookComplementOutcome,
  GetBookComplementUseCase,
} from '@pick-a-book/bibliography-application';
import type { Result } from '@pick-a-book/shared-result';

import {
  detectedBooksOf,
  type FailureOf,
  type ReadsShelfScan,
  type ScanReadingFailure,
} from './detected-books-of-scan';

type ReadsBookComplement = Pick<GetBookComplementUseCase, 'execute'>;

export type GetShelfPhotoBookComplementFailure =
  | ScanReadingFailure
  | FailureOf<ReadsBookComplement>;

/**
 * What Google Books brings to one book of an upload of the owner
 * (specs/004-bibliographic-enrichment, US3). Carries no rule of either context (ADR 0003).
 */
export class GetShelfPhotoBookComplementUseCase {
  constructor(
    private readonly recognition: ReadsShelfScan,
    private readonly bibliography: ReadsBookComplement,
  ) {}

  async execute(command: {
    readonly id: string;
    readonly position: number;
  }): Promise<Result<BookComplementOutcome, GetShelfPhotoBookComplementFailure>> {
    const books = await detectedBooksOf(this.recognition, command.id);
    if (!books.ok) {
      return books;
    }
    return this.bibliography.execute({ ...books.value, position: command.position });
  }
}
