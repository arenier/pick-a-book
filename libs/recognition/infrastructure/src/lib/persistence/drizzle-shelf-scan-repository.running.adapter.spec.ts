import type { ScanAttemptPolicy, ShelfScanId } from '@pick-a-book/recognition-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { aMigratedRepository, aNewScan, books, ownerId } from '../testing/test-repository.js';

/**
 * Whether an analysis of a photo is running (specs/005-authentication, FR-018), against Postgres:
 * the same rule that refuses a second one, read on its own.
 */
const policy = {
  dailyLimit: 50,
  timeZone: 'Europe/Paris',
  lease: 300_000,
} satisfies ScanAttemptPolicy;

/** A migrated repository, with a photo to analyse. Called inside a `describe`. */
function aRepository() {
  const { pool, repository } = aMigratedRepository();

  return {
    pool,
    repository,
    aScan: async () => {
      const scan = aNewScan(ownerId(`running-${crypto.randomUUID()}`));
      await repository.createPending(scan);
      return scan.id;
    },
    isRunning: async (id: ShelfScanId) => repository.hasRunningAttempt(id, policy.lease),
  };
}

describe('DrizzleShelfScanRepositoryAdapter, hasRunningAttempt', () => {
  const { pool, repository, aScan, isRunning } = aRepository();

  it('says no for a photo that was never analysed', async () => {
    await expect(isRunning(await aScan())).resolves.toBe(false);
  });

  it('says yes from the start of an analysis to its end', async () => {
    const id = await aScan();
    const attempt = unwrap(await repository.startAttempt(id, policy));

    await expect(isRunning(id)).resolves.toBe(true);

    await repository.markCompleted(id, attempt, books);
    await expect(isRunning(id)).resolves.toBe(false);
  });

  it('says yes for a photo that failed before and is analysed again', async () => {
    const id = await aScan();
    await repository.markFailed(id, unwrap(await repository.startAttempt(id, policy)));
    await expect(isRunning(id)).resolves.toBe(false);

    await repository.startAttempt(id, policy);

    await expect(isRunning(id)).resolves.toBe(true);
  });

  // The instance that ran it died: nobody will ever close it.
  it('says no for an analysis open for longer than its lease', async () => {
    const id = await aScan();
    await repository.startAttempt(id, policy);
    await pool.query(
      "update scan_attempts set started_at = now() - interval '6 minutes' where upload_id = $1",
      [id.value],
    );

    await expect(isRunning(id)).resolves.toBe(false);
  });

  it('says nothing of another photo', async () => {
    const other = await aScan();
    await repository.startAttempt(await aScan(), policy);

    await expect(isRunning(other)).resolves.toBe(false);
  });
});
