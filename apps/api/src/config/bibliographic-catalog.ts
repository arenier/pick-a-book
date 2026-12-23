import type { NodeEnvironment } from './environment';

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

/**
 * The catalogue to reconcile against: `bnf`, required in production, `stub` when unset elsewhere. A
 * wrong value is added to `problems`. A verdict is kept for good: one the stub gave in production
 * would still be served once the configuration is right.
 */
export function readBibliographicCatalog(
  read: (name: string) => string | undefined,
  nodeEnv: NodeEnvironment,
  problems: string[],
): BibliographicCatalogConfiguration {
  const configured = read('BIBLIOGRAPHIC_CATALOG_PROVIDER');
  if (configured === undefined && nodeEnv === 'production') {
    problems.push('BIBLIOGRAPHIC_CATALOG_PROVIDER is required in production and is not set');
    // The fallback never escapes: a non-empty `problems` throws before the caller returns.
    return { provider: 'stub' };
  }

  const raw = configured ?? 'stub';
  const provider = BIBLIOGRAPHIC_CATALOG_PROVIDERS.find((candidate) => candidate === raw);
  if (provider === undefined) {
    problems.push(
      `BIBLIOGRAPHIC_CATALOG_PROVIDER is "${raw}" — expected one of ${BIBLIOGRAPHIC_CATALOG_PROVIDERS.join(', ')}`,
    );
    // The fallback never escapes: a non-empty `problems` throws before the caller returns.
    return { provider: 'stub' };
  }
  if (nodeEnv === 'production' && provider !== 'bnf') {
    problems.push(
      `BIBLIOGRAPHIC_CATALOG_PROVIDER must be "bnf" in production — it is "${provider}"`,
    );
  }
  return { provider };
}
