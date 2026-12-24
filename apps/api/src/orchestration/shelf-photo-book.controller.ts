import { BadRequestException, Controller, Get, Logger, Param } from '@nestjs/common';
import type { BookDetailsDto, EditionDetailsDto } from '@pick-a-book/bibliography-application';

import { GetShelfPhotoBookDetailsUseCase } from './get-shelf-photo-book-details.use-case';
import { valueOrHttpException } from './value-or-http-exception';

/**
 * One confirmed book of an upload (specs/004-bibliographic-enrichment, contracts/book-card-api.md):
 * `GET /shelf-photos/{id}/books/{position}/details` answers what the catalogue says of it. The
 * catalogue is asked only when the kept record is a light one, whose full one is then kept.
 *
 * The answer is rebuilt field by field from the DTO (`controllers.md`), its unknown fields left out.
 */
@Controller('shelf-photos')
export class ShelfPhotoBookController {
  private readonly logger = new Logger(ShelfPhotoBookController.name);

  constructor(private readonly getBookDetails: GetShelfPhotoBookDetailsUseCase) {}

  @Get(':id/books/:position/details')
  async details(
    @Param('id') id: string,
    @Param('position') position: string,
  ): Promise<BookDetailsDto> {
    const found = await this.getBookDetails.execute({ id, position: positionOf(position) });

    return toDetailsResponse(valueOrHttpException(found, this.logger));
  }
}

/** The index of a book on its shelf: digits only, which `Number` alone would not check. */
function positionOf(raw: string): number {
  if (!/^\d{1,9}$/u.test(raw)) {
    throw new BadRequestException('position must be an integer >= 0');
  }

  return Number(raw);
}

function toDetailsResponse(details: BookDetailsDto): BookDetailsDto {
  return {
    isComplete: details.isComplete,
    recordUrl: details.recordUrl,
    updatedOn: details.updatedOn,
    genre: details.genre,
    language: details.language,
    originalLanguage: details.originalLanguage,
    originalTitle: details.originalTitle,
    summary:
      details.summary === undefined
        ? undefined
        : { text: details.summary.text, source: details.summary.source },
    edition: toEditionResponse(details.edition),
  };
}

function toEditionResponse(edition: EditionDetailsDto): EditionDetailsDto {
  const { collection, price } = edition;

  return {
    publisher: edition.publisher,
    year: edition.year,
    pages: edition.pages,
    format: edition.format,
    collection:
      collection === undefined ? undefined : { name: collection.name, number: collection.number },
    price: price === undefined ? undefined : { amount: price.amount, currency: price.currency },
    isbn: edition.isbn,
  };
}
