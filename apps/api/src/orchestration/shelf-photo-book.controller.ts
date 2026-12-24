import {
  BadRequestException,
  Controller,
  Get,
  Header,
  HttpStatus,
  Logger,
  Param,
  Res,
} from '@nestjs/common';
import type {
  BookComplementDto,
  BookDetailsDto,
  EditionDetailsDto,
} from '@pick-a-book/bibliography-application';

import { GetShelfPhotoBookComplementUseCase } from './get-shelf-photo-book-complement.use-case';
import { GetShelfPhotoBookDetailsUseCase } from './get-shelf-photo-book-details.use-case';
import { valueOrHttpException } from './value-or-http-exception';

/** The one thing a route needs of the response: to say there is nothing. */
interface AnswersStatus {
  status(code: number): unknown;
}

/**
 * One confirmed book of an upload (specs/004-bibliographic-enrichment, contracts/book-card-api.md).
 *
 * `GET /shelf-photos/{id}/books/{position}/details` answers what the catalogue says of it. The
 * catalogue is asked only when the kept record is a light one, whose full one is then kept.
 *
 * `GET …/complement` answers what Google Books brings when the BnF has no summary: a route of its
 * own, so that the card never waits for it. Nothing of it is kept, by the browser either.
 *
 * The answer is rebuilt field by field from the DTO (`controllers.md`), its unknown fields left out.
 */
@Controller('shelf-photos')
export class ShelfPhotoBookController {
  private readonly logger = new Logger(ShelfPhotoBookController.name);

  constructor(
    private readonly getBookDetails: GetShelfPhotoBookDetailsUseCase,
    private readonly getBookComplement: GetShelfPhotoBookComplementUseCase,
  ) {}

  @Get(':id/books/:position/details')
  async details(
    @Param('id') id: string,
    @Param('position') position: string,
  ): Promise<BookDetailsDto> {
    const found = await this.getBookDetails.execute({ id, position: positionOf(position) });

    return toDetailsResponse(valueOrHttpException(found, this.logger));
  }

  @Get(':id/books/:position/complement')
  @Header('Cache-Control', 'no-store')
  async complement(
    @Param('id') id: string,
    @Param('position') position: string,
    @Res({ passthrough: true }) response: AnswersStatus,
  ): Promise<BookComplementDto | undefined> {
    const asked = { id, position: positionOf(position) };
    const outcome = valueOrHttpException(await this.getBookComplement.execute(asked), this.logger);
    if (outcome.kind === 'found') {
      return toComplementResponse(outcome.complement);
    }
    if (outcome.kind === 'unavailable') {
      this.logger.warn(`No complement for book ${asked.position} of scan ${id}: ${outcome.cause}`);
    }
    response.status(HttpStatus.NO_CONTENT);
    return undefined;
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

function toComplementResponse(complement: BookComplementDto): BookComplementDto {
  const { summary, coverUrl, link, language } = complement;

  return {
    summary,
    ...(coverUrl === undefined ? {} : { coverUrl }),
    link,
    ...(language === undefined ? {} : { language }),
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
