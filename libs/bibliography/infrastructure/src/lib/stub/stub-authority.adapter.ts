import type {
  AuthorityId,
  AuthorityPort,
  CatalogUnavailable,
} from '@pick-a-book/bibliography-domain';
import { ok, type Result } from '@pick-a-book/shared-result';

/** The authority the stub catalogue gives Marguerite Duras: an identifier made up for the stub. */
export const DURAS_AUTHORITY = 'ark:/12148/cbstubduras';

const REJECTED_FORMS = new Map<string, readonly string[]>([
  [DURAS_AUTHORITY, ['Donnadieu, Marguerite']],
]);

/**
 * The authority records of the stub catalogue, for working without the BnF: Marguerite Duras is
 * also known by her birth name, as the BnF's record for her says.
 */
export class StubAuthorityAdapter implements AuthorityPort {
  async rejectedForms(
    id: AuthorityId,
    _signal: AbortSignal,
  ): Promise<Result<readonly string[], CatalogUnavailable>> {
    return ok(REJECTED_FORMS.get(id.value) ?? []);
  }
}
