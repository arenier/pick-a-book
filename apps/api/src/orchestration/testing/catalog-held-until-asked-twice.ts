import type {
  BibliographicCatalogPort,
  CatalogQuery,
  CatalogRecordId,
} from '@pick-a-book/bibliography-domain';
import { StubBibliographicCatalogAdapter } from '@pick-a-book/bibliography-infrastructure';

/**
 * A catalogue that holds the first query it receives until it is asked the same again: two
 * reconciliations of one scan are then both under way before either keeps that book, which an
 * instant catalogue never lets happen. It holds that one alone: the requests at once are bounded
 * for all the reconciliations together, and a whole shelf held would leave the second no slot.
 */
export class CatalogHeldUntilAskedTwice implements BibliographicCatalogPort {
  private heldQuery: string | undefined;
  private release: (() => void) | undefined;

  constructor(
    private readonly catalog: BibliographicCatalogPort = new StubBibliographicCatalogAdapter(),
  ) {}

  get name() {
    return this.catalog.name;
  }

  async search(query: CatalogQuery, signal: AbortSignal) {
    const key = JSON.stringify(query);
    if (this.heldQuery === undefined) {
      this.heldQuery = key;
      await new Promise<void>((resolve) => {
        this.release = resolve;
      });
    } else if (key === this.heldQuery) {
      this.release?.();
    }
    return this.catalog.search(query, signal);
  }

  async findFull(id: CatalogRecordId, signal: AbortSignal) {
    return this.catalog.findFull(id, signal);
  }
}
