import type {
  ShelfPhotoStoragePort,
  ShelfScanRepositoryPort,
} from '@pick-a-book/recognition-domain';
import {
  DrizzleShelfScanRepositoryAdapter,
  GcsShelfPhotoStorageAdapter,
} from '@pick-a-book/recognition-infrastructure';
import { Pool } from 'pg';
import { afterAll, describe, expect, expectTypeOf, it } from 'vitest';

import { createShelfScanArchive, type ShelfScanArchive } from './shelf-scan-archive.factory';

const configuration = {
  bucketName: 'pick-a-book-photos',
  bucketEmulatorHost: undefined,
};

describe('createShelfScanArchive', () => {
  // Nothing is contacted here: the pool connects lazily, on its first query.
  const pool = new Pool({ connectionString: 'postgresql://user:secret@localhost:5433/db' });

  afterAll(async () => {
    await pool.end();
  });

  it('binds the bucket and the Postgres adapters', () => {
    const archive = createShelfScanArchive(configuration, pool);

    expect(archive.storage).toBeInstanceOf(GcsShelfPhotoStorageAdapter);
    expect(archive.repository).toBeInstanceOf(DrizzleShelfScanRepositoryAdapter);
  });

  // The use cases are handed ports: nothing past the composition root may reach for the
  // adapter behind one, nor for the bucket client it wraps.
  // The pool belongs to the database module: the archive neither migrates nor closes it.
  it('hands out ports, never the adapters or the clients behind them', () => {
    const archive: ShelfScanArchive = createShelfScanArchive(configuration, pool);

    expectTypeOf(archive.storage).toEqualTypeOf<ShelfPhotoStoragePort>();
    expectTypeOf(archive.repository).toEqualTypeOf<ShelfScanRepositoryPort>();
    expect(Object.keys(archive)).toStrictEqual(['storage', 'repository']);
  });
});
