import { Controller, Get, HttpCode, Logger, Param, Post } from '@nestjs/common';
import type {
  BookReconciliationDto,
  ReferenceDto,
  ShelfReconciliationDto,
} from '@pick-a-book/bibliography-application';
import type { Result } from '@pick-a-book/shared-result';

import { GetShelfPhotoReconciliationUseCase } from './get-shelf-photo-reconciliation.use-case';
import { toHttpException, type OrchestrationError } from './orchestration-http-error';
import { ReconcileShelfPhotoUseCase } from './reconcile-shelf-photo.use-case';

/**
 * The reconciliation of an upload's books (contracts/reconciliation-api.md §1, §2):
 *
 * - `POST /shelf-photos/{id}/reconciliation` reconciles the books still to search, and answers
 *   the state of all of them — a 200, since it creates no resource and can be replayed;
 * - `GET /shelf-photos/{id}/reconciliation` reads the kept state, without asking the catalogue.
 *
 * A route that crosses two contexts, so it goes through the orchestration's use cases (ADR 0003).
 * The answer is rebuilt field by field from the DTO (`controllers.md`): no score, catalogue or
 * cause of a « non vérifié » can reach the client by a field added one day (FR-018).
 */
@Controller('shelf-photos')
export class ShelfPhotoReconciliationController {
  private readonly logger = new Logger(ShelfPhotoReconciliationController.name);

  constructor(
    private readonly reconcileShelfPhoto: ReconcileShelfPhotoUseCase,
    private readonly getShelfPhotoReconciliation: GetShelfPhotoReconciliationUseCase,
  ) {}

  @Post(':id/reconciliation')
  @HttpCode(200)
  async reconcile(@Param('id') id: string): Promise<ShelfReconciliationDto> {
    return toResponse(this.orRespondWithError(await this.reconcileShelfPhoto.execute({ id })));
  }

  @Get(':id/reconciliation')
  async read(@Param('id') id: string): Promise<ShelfReconciliationDto> {
    return toResponse(
      this.orRespondWithError(await this.getShelfPhotoReconciliation.execute({ id })),
    );
  }

  /**
   * The value of a success, or the HTTP exception of a failure. Books bibliography could not read
   * are a drift between the contexts: the caller gets a generic 500, the reason goes to the logs.
   */
  private orRespondWithError<T>(result: Result<T, OrchestrationError>): T {
    if (result.ok) {
      return result.value;
    }
    if (result.error.kind === 'invalid-value') {
      this.logger.error(result.error.message, result.error.stack);
    }

    throw toHttpException(result.error);
  }
}

function toResponse(reconciliation: ShelfReconciliationDto): ShelfReconciliationDto {
  return { books: reconciliation.books.map((book) => toBookResponse(book)) };
}

function toBookResponse(book: BookReconciliationDto): BookReconciliationDto {
  const base = {
    position: book.position,
    read: {
      title: book.read.title,
      ...(book.read.author === undefined ? {} : { author: book.read.author }),
    },
  };
  switch (book.status) {
    case 'confirmed': {
      return {
        ...base,
        status: book.status,
        reference: toReferenceResponse(book.reference),
        confirmedBy: book.confirmedBy,
        titleOnly: book.titleOnly,
      };
    }
    case 'ambiguous': {
      return {
        ...base,
        status: book.status,
        candidates: book.candidates.map((candidate) => toReferenceResponse(candidate)),
      };
    }
    case 'not_found':
    case 'not_verified':
    case 'pending': {
      return { ...base, status: book.status };
    }
    default: {
      const unhandled: never = book;

      return unhandled;
    }
  }
}

function toReferenceResponse(reference: ReferenceDto): ReferenceDto {
  return { recordId: reference.recordId, title: reference.title, authors: [...reference.authors] };
}
