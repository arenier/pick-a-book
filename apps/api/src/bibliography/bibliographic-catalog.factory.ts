import type { AuthorityPort, BibliographicCatalogPort } from '@pick-a-book/bibliography-domain';
import {
  BnfAuthorityAdapter,
  BnfSruCatalogAdapter,
  OfflineBibliographicCatalogAdapter,
  StubAuthorityAdapter,
  StubBibliographicCatalogAdapter,
} from '@pick-a-book/bibliography-infrastructure';

import type { BibliographicCatalogConfiguration } from '../config/bibliographic-catalog';

/** What the reconciliation asks: the catalogue that decides, and the authorities of its authors. */
export interface BibliographicSources {
  readonly catalog: BibliographicCatalogPort;
  readonly authorities: AuthorityPort;
}

/**
 * Turns the validated configuration into the catalogue the reconciliation asks (ADR 0014).
 *
 * Lives in the composition root, the only place allowed to know
 * `bibliography-infrastructure` (ADR 0002). Written as guards ending on the stub, like
 * `createShelfScanner` and for the same reason: a provider left out here falls back to the
 * stub instead of failing to compile, so the spec asserts the binding of each provider by name.
 */
export function createBibliographicCatalog(
  configuration: BibliographicCatalogConfiguration,
): BibliographicSources {
  if (configuration.provider === 'bnf') {
    return { catalog: new BnfSruCatalogAdapter(), authorities: new BnfAuthorityAdapter() };
  }

  if (configuration.provider === 'offline') {
    const offline = new OfflineBibliographicCatalogAdapter();
    return { catalog: offline, authorities: offline };
  }

  return {
    catalog: new StubBibliographicCatalogAdapter(),
    authorities: new StubAuthorityAdapter(),
  };
}
