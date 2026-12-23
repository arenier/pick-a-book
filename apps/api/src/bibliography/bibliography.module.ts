import { Module } from '@nestjs/common';
import {
  DEFAULT_RECONCILIATION_LIMITS,
  GetShelfReconciliationUseCase,
  ReconcileDetectedBooksUseCase,
} from '@pick-a-book/bibliography-application';
import {
  AUTHORITY_PORT,
  BIBLIOGRAPHIC_CATALOG_PORT,
  BOOK_RECONCILIATION_REPOSITORY_PORT,
  MatchingSettings,
  type AuthorityPort,
  type BibliographicCatalogPort,
  type BookReconciliationRepositoryPort,
} from '@pick-a-book/bibliography-domain';
import { DrizzleBookReconciliationRepositoryAdapter } from '@pick-a-book/bibliography-infrastructure';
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
      providers: [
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
          provide: ReconcileDetectedBooksUseCase,
          useFactory: (
            catalog: BibliographicCatalogPort,
            authorities: AuthorityPort,
            repository: BookReconciliationRepositoryPort,
          ) =>
            new ReconcileDetectedBooksUseCase(
              catalog,
              authorities,
              repository,
              MatchingSettings.defaults(),
              DEFAULT_RECONCILIATION_LIMITS,
            ),
          inject: [BIBLIOGRAPHIC_CATALOG_PORT, AUTHORITY_PORT, BOOK_RECONCILIATION_REPOSITORY_PORT],
        },
        {
          provide: GetShelfReconciliationUseCase,
          useFactory: (repository: BookReconciliationRepositoryPort) =>
            new GetShelfReconciliationUseCase(repository),
          inject: [BOOK_RECONCILIATION_REPOSITORY_PORT],
        },
      ],
      exports: [ReconcileDetectedBooksUseCase, GetShelfReconciliationUseCase],
    };
  }
}
