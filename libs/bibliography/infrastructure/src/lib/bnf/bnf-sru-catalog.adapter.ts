import {
  CatalogName,
  type BibliographicCatalogPort,
  type CatalogPage,
  type CatalogQuery,
  type CatalogUnavailable,
} from '@pick-a-book/bibliography-domain';
import { map, ok, unwrap, type Result } from '@pick-a-book/shared-result';

import { fetchSru, searchUrl } from './sru-request.js';
import { readSearchResponse } from './sru-response.js';

/**
 * The general catalogue of the BnF through its SRU API, the one judge of a reconciliation
 * (ADR 0014). It runs one query and never decides to stop: the cascade belongs to the
 * application (research.md §6).
 */
export class BnfSruCatalogAdapter implements BibliographicCatalogPort {
  readonly name = unwrap(CatalogName.of('bnf'));

  /** `transport` is injected so that the specs replay recorded answers (adapters.md). */
  constructor(private readonly transport: typeof globalThis.fetch = globalThis.fetch) {}

  async search(
    query: CatalogQuery,
    signal: AbortSignal,
  ): Promise<Result<CatalogPage, CatalogUnavailable>> {
    const url = searchUrl(query);
    if (url === undefined) {
      return ok({ records: [] });
    }
    const body = await fetchSru(this.transport, url, signal);
    if (!body.ok) {
      return body;
    }
    return map(readSearchResponse(body.value, query.format), (records) => ({ records }));
  }
}
