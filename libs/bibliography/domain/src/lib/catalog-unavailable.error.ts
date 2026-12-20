/**
 * Why a catalogue failed a query: it did not answer (worth one more try), or its answer did not
 * prove itself (never retried: the same query would get the same answer).
 */
export type CatalogUnavailableCause = 'unavailable' | 'invalid_response';

/**
 * The catalogue could not answer a query. An expected failure of the catalogue ports, returned and
 * never thrown (ADR 0013): it makes a book « non vérifié », never « non trouvé ».
 */
export class CatalogUnavailable extends Error {
  readonly kind = 'catalog-unavailable';

  constructor(override readonly cause: CatalogUnavailableCause) {
    super(`The catalogue failed the query: ${cause}`);
    this.name = 'CatalogUnavailable';
  }
}
