import type { TestingModuleBuilder } from '@nestjs/testing';
import {
  InMemoryBookReconciliationRepository,
  InMemoryFullRecordRepository,
} from '@pick-a-book/bibliography-application/testing';
import {
  BOOK_RECONCILIATION_REPOSITORY_PORT,
  FULL_RECORD_REPOSITORY_PORT,
} from '@pick-a-book/bibliography-domain';
import { InMemoryShelfScanRepository } from '@pick-a-book/recognition-application/testing';

import { DATABASE_POOL } from '../../database/database.module';
import { anInMemoryPhotoStorage } from '../../recognition/testing/in-memory-photo-storage';

/**
 * The pool, the archive, the reconciliations and the full records of `AppModule` replaced by doubles: neither
 * Postgres nor the bucket is touched, and the migrations never run.
 */
export function withoutInfrastructure(builder: TestingModuleBuilder): TestingModuleBuilder {
  return builder
    .overrideProvider(DATABASE_POOL)
    .useValue({
      end: async (): Promise<void> => {
        // Nothing to release: no pool was opened.
      },
    })
    .overrideProvider('ShelfScanArchive')
    .useValue({
      storage: anInMemoryPhotoStorage(),
      repository: new InMemoryShelfScanRepository(),
    })
    .overrideProvider(BOOK_RECONCILIATION_REPOSITORY_PORT)
    .useValue(new InMemoryBookReconciliationRepository())
    .overrideProvider(FULL_RECORD_REPOSITORY_PORT)
    .useValue(new InMemoryFullRecordRepository());
}
