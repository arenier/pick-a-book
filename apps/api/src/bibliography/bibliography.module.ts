import { Module, type Provider } from '@nestjs/common';
import {
  DEFAULT_RECONCILIATION_LIMITS,
  GetBookDetailsUseCase,
  GetShelfReconciliationUseCase,
  MAX_CATALOG_REQUESTS,
  ReconcileDetectedBooksUseCase,
  RequestSlots,
} from '@pick-a-book/bibliography-application';
import {
  AUTHORITY_PORT,
  BIBLIOGRAPHIC_CATALOG_PORT,
  BOOK_DETAILS_READER_PORT,
  BOOK_RECONCILIATION_REPOSITORY_PORT,
  FULL_RECORD_REPOSITORY_PORT,
  MatchingSettings,
  type AuthorityPort,
  type BibliographicCatalogPort,
  type BookDetailsReaderPort,
  type BookReconciliationRepositoryPort,
  type FullRecordRepositoryPort,
} from '@pick-a-book/bibliography-domain';
import {
  BnfBookDetailsReaderAdapter,
  DrizzleBookReconciliationRepositoryAdapter,
  DrizzleFullRecordRepositoryAdapter,
} from '@pick-a-book/bibliography-infrastructure';
import type { Pool } from 'pg';

import type { Environment } from '../config/environment';
import { DATABASE_POOL } from '../database/database.module';
import {
  createBibliographicCatalog,
  type BibliographicSources,
} from './bibliographic-catalog.factory';

const BIBLIOGRAPHIC_SOURCES = 'BibliographicSources';

/**
 * Composition root of the bibliography context: the only place that knows
 * `bibliography-infrastructure` (ADR 0002). It serves no route of its own; it exports its use
 * cases to the orchestration, which hands them the books of a scan (ADR 0003).
 *
 * The matching settings and the limits are the measured ones (research.md §5, §7): no
 * configuration moves them, only the bench does.
 */
@Module({})
export class BibliographyModule {
  static withEnvironment(environment: Pick<Environment, 'bibliographicCatalog'>) {
    return {
      module: BibliographyModule,
      providers: [...providersOfPorts(environment), ...providersOfUseCases()],
      exports: [
        ReconcileDetectedBooksUseCase,
        GetShelfReconciliationUseCase,
        GetBookDetailsUseCase,
      ],
    };
  }
}

/** Each port of the context, bound to its adapter, and the slots its requests share. */
function providersOfPorts(environment: Pick<Environment, 'bibliographicCatalog'>): Provider[] {
  return [
    {
      provide: BIBLIOGRAPHIC_SOURCES,
      useFactory: () => createBibliographicCatalog(environment.bibliographicCatalog),
    },
    {
      provide: BIBLIOGRAPHIC_CATALOG_PORT,
      useFactory: (sources: BibliographicSources) => sources.catalog,
      inject: [BIBLIOGRAPHIC_SOURCES],
    },
    {
      provide: AUTHORITY_PORT,
      useFactory: (sources: BibliographicSources) => sources.authorities,
      inject: [BIBLIOGRAPHIC_SOURCES],
    },
    {
      provide: BOOK_RECONCILIATION_REPOSITORY_PORT,
      useFactory: (pool: Pool) => new DrizzleBookReconciliationRepositoryAdapter(pool),
      inject: [DATABASE_POOL],
    },
    {
      provide: FULL_RECORD_REPOSITORY_PORT,
      useFactory: (pool: Pool) => new DrizzleFullRecordRepositoryAdapter(pool),
      inject: [DATABASE_POOL],
    },
    // Every catalogue writes its records as the BnF does, the stub included.
    { provide: BOOK_DETAILS_READER_PORT, useFactory: () => new BnfBookDetailsReaderAdapter() },
    // One for the instance: reconciliations and cards share the bound on the BnF.
    { provide: RequestSlots, useFactory: () => new RequestSlots(MAX_CATALOG_REQUESTS) },
  ];
}

/** The use cases, each over the ports it needs. */
function providersOfUseCases(): Provider[] {
  return [
    {
      provide: ReconcileDetectedBooksUseCase,
      useFactory: (
        catalog: BibliographicCatalogPort,
        authorities: AuthorityPort,
        repository: BookReconciliationRepositoryPort,
        slots: RequestSlots,
      ) =>
        new ReconcileDetectedBooksUseCase(
          catalog,
          authorities,
          repository,
          MatchingSettings.defaults(),
          DEFAULT_RECONCILIATION_LIMITS,
          slots,
        ),
      inject: [
        BIBLIOGRAPHIC_CATALOG_PORT,
        AUTHORITY_PORT,
        BOOK_RECONCILIATION_REPOSITORY_PORT,
        RequestSlots,
      ],
    },
    {
      provide: GetBookDetailsUseCase,
      useFactory: (
        repository: BookReconciliationRepositoryPort,
        reader: BookDetailsReaderPort,
        catalog: BibliographicCatalogPort,
        fullRecords: FullRecordRepositoryPort,
        slots: RequestSlots,
      ) => new GetBookDetailsUseCase(repository, reader, catalog, fullRecords, slots),
      inject: [
        BOOK_RECONCILIATION_REPOSITORY_PORT,
        BOOK_DETAILS_READER_PORT,
        BIBLIOGRAPHIC_CATALOG_PORT,
        FULL_RECORD_REPOSITORY_PORT,
        RequestSlots,
      ],
    },
    {
      provide: GetShelfReconciliationUseCase,
      useFactory: (repository: BookReconciliationRepositoryPort) =>
        new GetShelfReconciliationUseCase(repository),
      inject: [BOOK_RECONCILIATION_REPOSITORY_PORT],
    },
  ];
}
