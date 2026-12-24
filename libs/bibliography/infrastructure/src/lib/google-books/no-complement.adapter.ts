import type { BookComplementPort } from '@pick-a-book/bibliography-domain';
import { ok } from '@pick-a-book/shared-result';

/** No complement source: without a key, the cards come from the BnF alone (specs/004, FR-016). */
export class NoComplementAdapter implements BookComplementPort {
  async find() {
    return ok([]);
  }
}
