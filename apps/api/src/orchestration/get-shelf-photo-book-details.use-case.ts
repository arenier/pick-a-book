import type { BookDetailsDto, GetBookDetailsUseCase } from '@pick-a-book/bibliography-application';
import type { Result } from '@pick-a-book/shared-result';

import {
  detectedBooksOf,
  type FailureOf,
  type ReadsShelfScan,
  type ScanReadingFailure,
} from './detected-books-of-scan';

type ReadsBookDetails = Pick<GetBookDetailsUseCase, 'execute'>;

export type GetShelfPhotoBookDetailsFailure = ScanReadingFailure | FailureOf<ReadsBookDetails>;

/**
 * The details of one book of an upload of the owner (specs/004-bibliographic-enrichment, US1).
 * Carries no rule of either context (ADR 0003).
 */
export class GetShelfPhotoBookDetailsUseCase {
  constructor(
    private readonly recognition: ReadsShelfScan,
    private readonly bibliography: ReadsBookDetails,
  ) {}

  async execute(command: {
    readonly id: string;
    readonly position: number;
  }): Promise<Result<BookDetailsDto, GetShelfPhotoBookDetailsFailure>> {
    const books = await detectedBooksOf(this.recognition, command.id);
    if (!books.ok) {
      return books;
    }
    return this.bibliography.execute({ ...books.value, position: command.position });
  }
}
