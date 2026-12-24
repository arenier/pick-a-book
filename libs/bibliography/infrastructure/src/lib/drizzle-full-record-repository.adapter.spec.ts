import { CatalogRecordId } from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { DrizzleFullRecordRepositoryAdapter } from './drizzle-full-record-repository.adapter.js';
import { readSearchResponse } from './bnf/sru-response.js';
import { recorded } from './testing/bnf-recordings.js';
import { aMigratedPool } from './testing/migrated-pool.js';

/** The recorded record under an ARK of its own, so that no case meets another's row. */
async function aFullRecord() {
  const ark = `ark:/12148/cb${crypto.randomUUID()}`;
  const xml = (await recorded('record-by-ark')).replaceAll('ark:/12148/cb46889296x', ark);
  const record = unwrap(readSearchResponse(xml, { format: 'full', maxRecords: 1 })).at(0);
  if (record === undefined) {
    throw new Error('the recording holds no record');
  }
  return record;
}

/** Runs against the Postgres of docker-compose. */
describe('DrizzleFullRecordRepositoryAdapter', () => {
  const pool = aMigratedPool();
  const repository = new DrizzleFullRecordRepositoryAdapter(pool);

  /** The kept record of an ARK. */
  const read = async (id: CatalogRecordId) => repository.find(id); // oxlint-disable-line unicorn/no-array-callback-reference -- a port's `find`, not an array's

  it('reads back a record as the catalogue wrote it', async () => {
    const record = await aFullRecord();

    await repository.save(record);

    await expect(read(record.id)).resolves.toStrictEqual(record);
  });

  it('knows nothing of a record never kept', async () => {
    const id = unwrap(CatalogRecordId.of(`ark:/12148/cb${crypto.randomUUID()}`));

    await expect(read(id)).resolves.toBeUndefined();
  });

  // A reader grown stricter would otherwise ask the catalogue again at every opening.
  it('replaces a record that no longer reads', async () => {
    const record = await aFullRecord();
    await pool.query('insert into full_records (record_id, raw) values ($1, $2)', [
      record.id.value,
      '<not a record',
    ]);
    await expect(read(record.id)).resolves.toBeUndefined();

    await repository.save(record);

    await expect(read(record.id)).resolves.toStrictEqual(record);
  });

  // Two cards of one work opened at once complete the same record.
  it('keeps one row when the same record is saved twice at once', async () => {
    const record = await aFullRecord();

    await Promise.all([repository.save(record), repository.save(record)]);

    const { rows } = await pool.query('select 1 from full_records where record_id = $1', [
      record.id.value,
    ]);
    expect(rows).toHaveLength(1);
  });
});
