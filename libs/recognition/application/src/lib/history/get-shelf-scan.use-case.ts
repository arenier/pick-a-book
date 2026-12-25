import {
  ShelfScanNotFound,
  type OwnerId,
  type ScanAttemptPolicy,
  type ShelfScanRepositoryPort,
} from '@pick-a-book/recognition-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';

import { findOwnedScan } from '../owned-shelf-scan.js';
import type { GetShelfScanCommand, ShelfScanDetailDto } from '../dto/shelf-scan-history.dto.js';
import { toDetailDto } from '../dto/to-shelf-scan-dto.js';

/**
 * The detail of one upload: how its analysis ended and, when it completed, the books it found, in
 * the order it gave them (specs/002-upload-history, US2, FR-007). It is the configured owner's:
 * an unknown id, a malformed one and someone else's are the same « not found » (FR-012). Reads
 * only (FR-013).
 *
 * It also says whether an analysis is running, for a screen whose answer was lost on the way
 * (specs/005-authentication, FR-018).
 */
export class GetShelfScanUseCase {
  constructor(
    private readonly ownerId: OwnerId,
    private readonly repository: ShelfScanRepositoryPort,
    private readonly attempts: Pick<ScanAttemptPolicy, 'lease'>,
  ) {}

  async execute(
    command: GetShelfScanCommand,
  ): Promise<Result<ShelfScanDetailDto, ShelfScanNotFound>> {
    const record = await findOwnedScan(this.repository, this.ownerId, command.id);
    if (record === undefined) {
      return err(new ShelfScanNotFound(command.id));
    }
    if (record.status === 'completed') {
      return ok(toDetailDto(record, false));
    }
    if (await this.repository.hasRunningAttempt(record.id, this.attempts.lease)) {
      return ok(toDetailDto(record, true));
    }
    // Nothing runs any more: it may have ended since the record was read, books and all.
    const settled = await this.repository.get(record.id);

    return ok(toDetailDto(settled ?? record, false));
  }
}
