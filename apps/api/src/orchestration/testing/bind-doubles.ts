import type { TestingModuleBuilder } from '@nestjs/testing';
import {
  GetShelfReconciliationUseCase,
  ReconcileDetectedBooksUseCase,
} from '@pick-a-book/bibliography-application';
import {
  AUTHORITY_PORT,
  BIBLIOGRAPHIC_CATALOG_PORT,
  BOOK_COMPLEMENT_PORT,
  BOOK_RECONCILIATION_REPOSITORY_PORT,
  FULL_RECORD_REPOSITORY_PORT,
  type AuthorityPort,
  type BibliographicCatalogPort,
  type BookComplementPort,
  type BookReconciliationRepositoryPort,
  type FullRecordRepositoryPort,
} from '@pick-a-book/bibliography-domain';
import type { ShelfScanRepositoryPort } from '@pick-a-book/recognition-domain';

import { anInMemoryPhotoStorage } from '../../recognition/testing/in-memory-photo-storage';

/** Bibliography as the orchestration calls it, to reconcile as to read. */
export type AnswersBooks = Pick<ReconcileDetectedBooksUseCase, 'execute'>;

/** The doubles behind the ports of the reconciliation routes. */
export interface ReconciliationDoubles {
  readonly scans: ShelfScanRepositoryPort;
  readonly reconciliations: BookReconciliationRepositoryPort;
  readonly fullRecords: FullRecordRepositoryPort;
  readonly catalog: BibliographicCatalogPort;
  readonly authorities: AuthorityPort;
  readonly complements: BookComplementPort;
  /**
   * In place of both use cases of bibliography, for an answer the real ones never give: a field
   * the contract does not name, books they refuse.
   */
  readonly bibliography: AnswersBooks | undefined;
}

/** Puts `doubles` behind the ports of `builder`. Excluded from the app build (`tsconfig.app.json`). */
export function bindDoubles(builder: TestingModuleBuilder, doubles: ReconciliationDoubles): void {
  builder
    .overrideProvider('ShelfScanArchive')
    .useValue({ storage: anInMemoryPhotoStorage(), repository: doubles.scans })
    .overrideProvider(BOOK_RECONCILIATION_REPOSITORY_PORT)
    .useValue(doubles.reconciliations)
    .overrideProvider(FULL_RECORD_REPOSITORY_PORT)
    .useValue(doubles.fullRecords)
    .overrideProvider(BIBLIOGRAPHIC_CATALOG_PORT)
    .useValue(doubles.catalog)
    .overrideProvider(AUTHORITY_PORT)
    .useValue(doubles.authorities)
    .overrideProvider(BOOK_COMPLEMENT_PORT)
    .useValue(doubles.complements);
  if (doubles.bibliography !== undefined) {
    builder
      .overrideProvider(ReconcileDetectedBooksUseCase)
      .useValue(doubles.bibliography)
      .overrideProvider(GetShelfReconciliationUseCase)
      .useValue(doubles.bibliography);
  }
}
