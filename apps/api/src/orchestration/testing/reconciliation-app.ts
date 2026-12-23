import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { LoggerModule } from 'nestjs-pino';

import { AppModule } from '../../app/app.module';
import { loadEnvironment } from '../../config/environment';
import { DATABASE_POOL } from '../../database/database.module';
import { applyHttpBoundary } from '../../http/http-boundary';
import { bindDoubles, type ReconciliationDoubles } from './bind-doubles';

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
  const builder = Test.createTestingModule({
    imports: [AppModule.withEnvironment(environment)],
  })
    .overrideModule(LoggerModule)
    .useModule(LoggerModule.forRoot({ pinoHttp: { level: 'silent' } }))
    .overrideProvider(DATABASE_POOL)
    .useValue({
      end: async (): Promise<void> => {
        // Nothing to release: no pool was opened.
      },
    });
  bindDoubles(builder, doubles);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  applyHttpBoundary(app, environment);
  await app.listen(0, '127.0.0.1');
  return app;
}
