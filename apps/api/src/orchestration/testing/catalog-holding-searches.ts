import { StubBibliographicCatalogAdapter } from '@pick-a-book/bibliography-infrastructure';

/**
 * The stub catalogue, whose searches can be held: the reconciliation that launched them then keeps
 * its slots until `release`. A full record is never held.
 */
export class CatalogHoldingSearches extends StubBibliographicCatalogAdapter {
  /** The searches that wait for `release`. */
  held = 0;
  private gate: Promise<void> | undefined;
  private open: (() => void) | undefined;

  hold(): void {
    this.gate = new Promise((resolve) => {
      this.open = resolve;
    });
  }

  release(): void {
    this.gate = undefined;
    this.open?.();
  }

  override async search(...asked: Parameters<StubBibliographicCatalogAdapter['search']>) {
    if (this.gate !== undefined) {
      this.held += 1;
      await this.gate;
    }
    return super.search(...asked);
  }
}
