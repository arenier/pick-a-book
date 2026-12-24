import { AuthorityId, CatalogQuery, CatalogRecordId } from '@pick-a-book/bibliography-domain';
import { unwrap, type Result } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { OfflineBibliographicCatalogAdapter } from './offline-bibliographic-catalog.adapter.js';

const catalog = new OfflineBibliographicCatalogAdapter();
const never = new AbortController().signal;

const causeOf = (result: Result<unknown, { readonly cause: string }>) =>
  result.ok ? 'ok' : result.error.cause;

describe('OfflineBibliographicCatalogAdapter', () => {
  it('is named offline', () => {
    expect(catalog.name.value).toBe('offline');
  });

  it('fails every search as unavailable', async () => {
    const query = unwrap(CatalogQuery.of({ title: 'La Peste', maxRecords: 20, format: 'full' }));

    expect(causeOf(await catalog.search(query, never))).toBe('unavailable');
  });

  it('fails every full record as unavailable', async () => {
    const id = unwrap(CatalogRecordId.of('ark:/12148/cb46889296x'));

    expect(causeOf(await catalog.findFull(id, never))).toBe('unavailable');
  });

  it('fails every authority as unavailable', async () => {
    const id = unwrap(AuthorityId.of('ark:/12148/cb11894767w'));

    expect(causeOf(await catalog.rejectedForms(id, never))).toBe('unavailable');
  });
});
