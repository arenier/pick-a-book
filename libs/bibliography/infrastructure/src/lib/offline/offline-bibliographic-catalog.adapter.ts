import {
  CatalogName,
  CatalogUnavailable,
  type AuthorityId,
  type AuthorityPort,
  type BibliographicCatalogPort,
  type CatalogPage,
  type CatalogQuery,
  type CatalogRecord,
  type CatalogRecordId,
} from '@pick-a-book/bibliography-domain';
import { err, unwrap, type Result } from '@pick-a-book/shared-result';

/**
 * A catalogue that never answers (`BIBLIOGRAPHIC_CATALOG_PROVIDER=offline`), to see the
 * « non vérifié » path end to end without cutting the network.
 */
export class OfflineBibliographicCatalogAdapter implements BibliographicCatalogPort, AuthorityPort {
  readonly name = unwrap(CatalogName.of('offline'));

  async search(
    _query: CatalogQuery,
    _signal: AbortSignal,
  ): Promise<Result<CatalogPage, CatalogUnavailable>> {
    return err(new CatalogUnavailable('unavailable'));
  }

  async findFull(
    _id: CatalogRecordId,
    _signal: AbortSignal,
  ): Promise<Result<CatalogRecord | undefined, CatalogUnavailable>> {
    return err(new CatalogUnavailable('unavailable'));
  }

  async rejectedForms(
    _id: AuthorityId,
    _signal: AbortSignal,
  ): Promise<Result<readonly string[], CatalogUnavailable>> {
    return err(new CatalogUnavailable('unavailable'));
  }
}
