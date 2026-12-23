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
 * `bibliography-infrastructure` (ADR 0002). The `switch` is exhaustive: the stub's verdicts are
 * kept for good, so a provider left out must fail the build rather than fall back to it.
 */
export function createBibliographicCatalog(
  configuration: BibliographicCatalogConfiguration,
): BibliographicSources {
  switch (configuration.provider) {
    case 'bnf': {
      return { catalog: new BnfSruCatalogAdapter(), authorities: new BnfAuthorityAdapter() };
    }
    case 'stub': {
      return {
        catalog: new StubBibliographicCatalogAdapter(),
        authorities: new StubAuthorityAdapter(),
      };
    }
    case 'offline': {
      const offline = new OfflineBibliographicCatalogAdapter();

      return { catalog: offline, authorities: offline };
    }
    default: {
      // Reached only when a provider was added without a case above: the assignment to `never` is
      // what fails the build, not a runtime check.
      const unhandled: never = configuration.provider;

      return unhandled;
    }
  }
}
