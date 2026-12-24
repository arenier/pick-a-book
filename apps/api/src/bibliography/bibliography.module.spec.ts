import { Inject } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  GetBookComplementUseCase,
  GetBookDetailsUseCase,
  GetShelfReconciliationUseCase,
  ReconcileDetectedBooksUseCase,
} from '@pick-a-book/bibliography-application';
import {
  AUTHORITY_PORT,
  BIBLIOGRAPHIC_CATALOG_PORT,
  BOOK_COMPLEMENT_PORT,
} from '@pick-a-book/bibliography-domain';
import {
  BnfSruCatalogAdapter,
  GoogleBooksComplementAdapter,
  NoComplementAdapter,
  OfflineBibliographicCatalogAdapter,
} from '@pick-a-book/bibliography-infrastructure';
import { describe, expect, it } from 'vitest';

import { UnusedDatabaseModule } from '../database/testing/unused-database.module';
import { BibliographyModule } from './bibliography.module';

/** What a module importing the bibliography one is handed: only what it exports. */
class Orchestrator {
  constructor(
    @Inject(ReconcileDetectedBooksUseCase) readonly reconcile: ReconcileDetectedBooksUseCase,
    @Inject(GetShelfReconciliationUseCase) readonly read: GetShelfReconciliationUseCase,
    @Inject(GetBookDetailsUseCase) readonly details: GetBookDetailsUseCase,
    @Inject(GetBookComplementUseCase) readonly complement: GetBookComplementUseCase,
  ) {}
}

/** The bibliography module, imported as the orchestration imports it. */
async function importedBy(provider: 'bnf' | 'stub' | 'offline', googleBooksApiKey?: string) {
  return Test.createTestingModule({
    imports: [
      UnusedDatabaseModule,
      BibliographyModule.withEnvironment({
        bibliographicCatalog: { provider },
        googleBooksApiKey,
      }),
    ],
    providers: [Orchestrator],
  }).compile();
}

describe('BibliographyModule', () => {
  it('exports its use cases to the modules that import it', async () => {
    const testing = await importedBy('stub');

    const orchestrator = testing.get(Orchestrator);

    expect(orchestrator.reconcile).toBeInstanceOf(ReconcileDetectedBooksUseCase);
    expect(orchestrator.read).toBeInstanceOf(GetShelfReconciliationUseCase);
    expect(orchestrator.details).toBeInstanceOf(GetBookDetailsUseCase);
    expect(orchestrator.complement).toBeInstanceOf(GetBookComplementUseCase);
  });

  it('binds the catalogue and its authorities from the configuration', async () => {
    const testing = await importedBy('bnf');

    expect(testing.get(BIBLIOGRAPHIC_CATALOG_PORT)).toBeInstanceOf(BnfSruCatalogAdapter);
  });

  it('binds the authorities to the same configuration', async () => {
    const testing = await importedBy('offline');

    expect(testing.get(AUTHORITY_PORT)).toBeInstanceOf(OfflineBibliographicCatalogAdapter);
  });

  it('asks Google Books only with a key', async () => {
    const without = await importedBy('stub');
    const withKey = await importedBy('stub', 'a-key');

    expect(without.get(BOOK_COMPLEMENT_PORT)).toBeInstanceOf(NoComplementAdapter);
    expect(withKey.get(BOOK_COMPLEMENT_PORT)).toBeInstanceOf(GoogleBooksComplementAdapter);
  });
});
