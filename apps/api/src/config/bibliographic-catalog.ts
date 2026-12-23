/**
 * Catalogue selection (ADR 0014). `bnf` is the general catalogue of the BnF, which needs no key;
 * `stub` answers from memory, so the API boots and reconciles with no network; `offline` never
 * answers, to see « non vérifié » and the relaunch locally (research.md §12).
 */
export type BibliographicCatalogProvider = 'bnf' | 'stub' | 'offline';

export interface BibliographicCatalogConfiguration {
  readonly provider: BibliographicCatalogProvider;
}

const BIBLIOGRAPHIC_CATALOG_PROVIDERS: readonly BibliographicCatalogProvider[] = [
  'bnf',
  'stub',
  'offline',
];

/** The catalogue to reconcile against; `stub` when unset. A wrong value is added to `problems`. */
export function readBibliographicCatalog(
  read: (name: string) => string | undefined,
  problems: string[],
): BibliographicCatalogConfiguration {
  const raw = read('BIBLIOGRAPHIC_CATALOG_PROVIDER') ?? 'stub';
  const provider = BIBLIOGRAPHIC_CATALOG_PROVIDERS.find((candidate) => candidate === raw);
  if (provider === undefined) {
    problems.push(
      `BIBLIOGRAPHIC_CATALOG_PROVIDER is "${raw}" — expected one of ${BIBLIOGRAPHIC_CATALOG_PROVIDERS.join(', ')}`,
    );
    // The fallback never escapes: a non-empty `problems` throws before the caller returns.
    return { provider: 'stub' };
  }
  return { provider };
}
