import type { BibliographicCatalogPort, CatalogQuery } from '@pick-a-book/bibliography-domain';
import { StubBibliographicCatalogAdapter } from '@pick-a-book/bibliography-infrastructure';

/**
 * A catalogue that holds every answer until one query has been asked twice: two reconciliations
 * of one scan are then both under way before either keeps anything, which an instant catalogue
 * never lets happen.
 */
export class CatalogHeldUntilAskedTwice implements BibliographicCatalogPort {
  private readonly asked = new Set<string>();
  private readonly held: (() => void)[] = [];
  private released = false;

  constructor(
    private readonly catalog: BibliographicCatalogPort = new StubBibliographicCatalogAdapter(),
  ) {}

  get name() {
    return this.catalog.name;
  }

  async search(query: CatalogQuery, signal: AbortSignal) {
    const key = JSON.stringify(query);
    if (this.asked.has(key)) {
      this.released = true;
      this.held.splice(0).forEach((release) => {
        release();
      });
    }
    this.asked.add(key);
    if (!this.released) {
      await new Promise<void>((resolve) => {
        this.held.push(resolve);
      });
    }
    return this.catalog.search(query, signal);
  }
}
