import type { AccessState } from '../features/access/model/access-state';
import { within } from '../features/access/api/within';
import type { Access } from './access';

/**
 * A `fetch` that gives no answer until the access of the device is settled, and has it checked again
 * when a request gets none (specs/005-authentication, research.md §9).
 *
 * What changes something is not even sent before: the API refuses a photo before it has read it,
 * which a browser may see as a cut connection rather than a 401. A read goes along with the check,
 * so that a page opens as fast as it did (SC-006), and only its answer waits.
 *
 * An access that could not be checked stops nothing: the API is the judge, and its failure has its
 * own words. The deadline of each request holds for these waits too.
 */
export function fetchBehindAccess(
  send: typeof fetch,
  access: Pick<Access, 'get' | 'settled' | 'recheck'>,
): typeof fetch {
  return async (input, init) => {
    refuseIfClosed(access.get());
    const signal = init?.signal ?? undefined;
    const early = isRead(init) ? send(input, init) : undefined;
    // Its failure is read below, once the access is settled: until then, nobody listens to it.
    early?.catch(ignored);
    refuseIfClosed(await within(signal, access.settled()));

    try {
      return await (early ?? send(input, init));
    } catch (error) {
      if (signal?.aborted !== true) {
        await within(signal, access.recheck());
      }
      throw error;
    }
  };
}

const isRead = (init: RequestInit | undefined): boolean => (init?.method ?? 'GET') === 'GET';

const ignored = (): void => {
  // Nothing to do yet.
};

function refuseIfClosed({ status }: AccessState): void {
  if (status === 'closed') {
    throw new Error('The access of this device is closed');
  }
}
