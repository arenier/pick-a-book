import {
  CatalogUnavailable,
  type AuthorityId,
  type AuthorityPort,
  type CatalogUnavailableCause,
} from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';

import { aborted } from './aborted.js';

/**
 * Authority records a spec writes in advance: the rejected forms of an author, a failure, or
 * silence until the caller aborts the request. An authority it was not told about has no rejected
 * form.
 *
 * It answers on a later turn of the event loop, as the real catalogue does: two books that need
 * the same authority at once are then really asking together.
 */
export class ScriptedAuthorities implements AuthorityPort {
  private readonly forms = new Map<string, readonly string[] | CatalogUnavailableCause>();
  private readonly silent = new Set<string>();
  private readonly asked: string[] = [];

  knows(authorityId: string, rejectedForms: readonly string[]): this {
    this.forms.set(authorityId, rejectedForms);
    return this;
  }

  fails(authorityId: string, cause: CatalogUnavailableCause): this {
    this.forms.set(authorityId, cause);
    return this;
  }

  /** Never answers: the request ends when the caller aborts it. */
  staysSilent(authorityId: string): this {
    this.silent.add(authorityId);
    return this;
  }

  callsFor(authorityId: string): number {
    return this.asked.filter((asked) => asked === authorityId).length;
  }

  async rejectedForms(
    id: AuthorityId,
    signal: AbortSignal,
  ): Promise<Result<readonly string[], CatalogUnavailable>> {
    this.asked.push(id.value);
    if (this.silent.has(id.value)) {
      await aborted(signal);
      return err(new CatalogUnavailable('unavailable'));
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    const known = this.forms.get(id.value) ?? [];
    return typeof known === 'string' ? err(new CatalogUnavailable(known)) : ok(known);
  }
}
