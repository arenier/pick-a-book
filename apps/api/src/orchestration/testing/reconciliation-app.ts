import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  AUTHORITY_PORT,
  BIBLIOGRAPHIC_CATALOG_PORT,
  BOOK_RECONCILIATION_REPOSITORY_PORT,
  type AuthorityPort,
  type BibliographicCatalogPort,
  type BookReconciliationRepositoryPort,
} from '@pick-a-book/bibliography-domain';
import type { ShelfScanRepositoryPort } from '@pick-a-book/recognition-domain';
import { LoggerModule } from 'nestjs-pino';

import { AppModule } from '../../app/app.module';
import { loadEnvironment } from '../../config/environment';
import { DATABASE_POOL } from '../../database/database.module';
import { applyHttpBoundary } from '../../http/http-boundary';
import { anInMemoryPhotoStorage } from '../../recognition/testing/in-memory-photo-storage';

/** The doubles behind the ports of the reconciliation routes. */
export interface ReconciliationDoubles {
  readonly scans: ShelfScanRepositoryPort;
  readonly reconciliations: BookReconciliationRepositoryPort;
  readonly catalog: BibliographicCatalogPort;
  readonly authorities: AuthorityPort;
}

/**
 * The real `AppModule`, listening on an ephemeral port, its ports on `doubles`: neither Postgres
 * nor the bucket nor a catalogue is reached. Excluded from the app build (`tsconfig.app.json`).
 */
export async function startReconciliationApp(
  doubles: ReconciliationDoubles,
  dailyScanLimit: number,
): Promise<NestExpressApplication> {
  const environment = loadEnvironment({
    DATABASE_URL: 'postgresql://user:secret@localhost:5433/db',
    BUCKET_NAME: 'pick-a-book-photos',
    NODE_ENV: 'test',
    DAILY_SCAN_LIMIT: String(dailyScanLimit),
  });
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.withEnvironment(environment)],
  })
    .overrideModule(LoggerModule)
    .useModule(LoggerModule.forRoot({ pinoHttp: { level: 'silent' } }))
    .overrideProvider(DATABASE_POOL)
    .useValue({
      end: async (): Promise<void> => {
        // Nothing to release: no pool was opened.
      },
    })
    .overrideProvider('ShelfScanArchive')
    .useValue({ storage: anInMemoryPhotoStorage(), repository: doubles.scans })
    .overrideProvider(BOOK_RECONCILIATION_REPOSITORY_PORT)
    .useValue(doubles.reconciliations)
    .overrideProvider(BIBLIOGRAPHIC_CATALOG_PORT)
    .useValue(doubles.catalog)
    .overrideProvider(AUTHORITY_PORT)
    .useValue(doubles.authorities)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  applyHttpBoundary(app, environment);
  await app.listen(0, '127.0.0.1');
  return app;
}
