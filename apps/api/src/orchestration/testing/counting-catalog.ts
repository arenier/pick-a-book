import type { BibliographicCatalogPort, CatalogQuery } from '@pick-a-book/bibliography-domain';
import { StubBibliographicCatalogAdapter } from '@pick-a-book/bibliography-infrastructure';

/**
 * The catalogue a spec hands the API, keeping what it was asked: a read of the kept state must
 * ask nothing (SC-005).
 */
export class CountingCatalog implements BibliographicCatalogPort {
  readonly asked: CatalogQuery[] = [];

  constructor(
    private readonly catalog: BibliographicCatalogPort = new StubBibliographicCatalogAdapter(),
  ) {}

  get name() {
    return this.catalog.name;
  }

  async search(query: CatalogQuery, signal: AbortSignal) {
    this.asked.push(query);
    return this.catalog.search(query, signal);
  }
}
