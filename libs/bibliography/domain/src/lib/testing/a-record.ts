import { unwrap } from '@pick-a-book/shared-result';

import { CatalogRecord, type CatalogRecordFields } from '../catalog-record.js';

let nextId = 0;

/**
 * A record for the matching specs: what a scenario does not name is a neutral value. Each call
 * gets a distinct ARK unless the scenario gives one.
 */
export function aRecord(fields: Partial<CatalogRecordFields> & { title: string }): CatalogRecord {
  nextId += 1;
  return unwrap(
    CatalogRecord.of({
      id: `ark:/12148/cbtest${String(nextId).padStart(4, '0')}`,
      authors: [],
      context: {},
      raw: '<record/>',
      format: 'unimarc',
      ...fields,
    }),
  );
}

/** An author of a record, main unless said otherwise. */
export function by(name: string, role: 'main' | 'secondary' = 'main', authorityId?: string) {
  return authorityId === undefined ? { name, role } : { name, role, authorityId };
}
