import type {
  AuthorityId,
  AuthorityPort,
  CatalogUnavailable,
} from '@pick-a-book/bibliography-domain';
import { ok, type Result } from '@pick-a-book/shared-result';

import { authorityUrl, fetchSru } from './sru-request.js';
import { readAuthorityResponse } from './sru-response.js';

/**
 * The rejected forms of the BnF's authority records (research.md §5.4). An answer is kept for the
 * life of the instance: an author's other names do not change between two shelves. A failure is
 * not kept, so that a later shelf asks again.
 */
export class BnfAuthorityAdapter implements AuthorityPort {
  private readonly known = new Map<string, readonly string[]>();

  constructor(private readonly transport: typeof globalThis.fetch = globalThis.fetch) {}

  async rejectedForms(
    id: AuthorityId,
    signal: AbortSignal,
  ): Promise<Result<readonly string[], CatalogUnavailable>> {
    const known = this.known.get(id.value);
    if (known !== undefined) {
      return ok(known);
    }
    const body = await fetchSru(this.transport, authorityUrl(id), signal);
    if (!body.ok) {
      return body;
    }
    const forms = readAuthorityResponse(body.value);
    if (forms.ok) {
      this.known.set(id.value, forms.value);
    }
    return forms;
  }
}
