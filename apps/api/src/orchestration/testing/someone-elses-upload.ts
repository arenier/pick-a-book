import { OwnerId, ShelfScanId } from '@pick-a-book/recognition-domain';
import { unwrap } from '@pick-a-book/shared-result';

import type { aRunningReconciliation } from './running-reconciliation';

/**
 * An analysed upload of someone else than the owner the API serves, and its id: it has the books
 * of the stub scanner, which a route that forgot the owner would answer for.
 */
export async function someoneElsesAnalysedUpload(api: ReturnType<typeof aRunningReconciliation>) {
  const id = await api.upload();
  await api.scan(id);
  const record = api.scans.records.get(id);
  if (record === undefined) {
    throw new Error(`no record for ${id}`);
  }
  const someoneElses = ShelfScanId.generate();
  api.scans.records.set(someoneElses.value, {
    ...record,
    id: someoneElses,
    ownerId: unwrap(OwnerId.of('someone-else')),
  });
  return someoneElses.value;
}
