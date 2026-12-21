import {
  BnfAuthorityAdapter,
  BnfSruCatalogAdapter,
  OfflineBibliographicCatalogAdapter,
  StubAuthorityAdapter,
  StubBibliographicCatalogAdapter,
} from '@pick-a-book/bibliography-infrastructure';
import { describe, expect, it } from 'vitest';

import { createBibliographicCatalog } from './bibliographic-catalog.factory';

describe('createBibliographicCatalog', () => {
  it('binds the stub catalogue and its authorities', () => {
    const sources = createBibliographicCatalog({ provider: 'stub' });

    expect(sources.catalog).toBeInstanceOf(StubBibliographicCatalogAdapter);
    expect(sources.authorities).toBeInstanceOf(StubAuthorityAdapter);
  });

  it('binds the BnF catalogue and its authorities', () => {
    const sources = createBibliographicCatalog({ provider: 'bnf' });

    expect(sources.catalog).toBeInstanceOf(BnfSruCatalogAdapter);
    expect(sources.authorities).toBeInstanceOf(BnfAuthorityAdapter);
  });

  it('binds the offline catalogue to both ports', () => {
    const sources = createBibliographicCatalog({ provider: 'offline' });

    expect(sources.catalog).toBeInstanceOf(OfflineBibliographicCatalogAdapter);
    expect(sources.authorities).toBeInstanceOf(OfflineBibliographicCatalogAdapter);
  });
});
