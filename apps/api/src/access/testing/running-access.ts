import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Logger as PinoLogger, LoggerModule } from 'nestjs-pino';
import { afterAll, beforeAll } from 'vitest';

import { UnusedDatabaseModule } from '../../database/testing/unused-database.module';
import { applyHttpBoundary } from '../../http/http-boundary';
import { buildLoggerOptions } from '../../logging/logger-options';
import { aCapturedLog } from '../../logging/testing/captured-log';
import { AccessModule } from '../access.module';
import { AccessDoubles, accessEnvironment, front } from './access-doubles';

async function startAccess(doubles: AccessDoubles, log: ReturnType<typeof aCapturedLog>) {
  const options = buildLoggerOptions({ nodeEnv: 'production', googleCloudProject: undefined });
  const moduleRef = await doubles
    .bindIn(
      Test.createTestingModule({
        imports: [
          LoggerModule.forRoot({ pinoHttp: [options, log.stream] }),
          UnusedDatabaseModule,
          AccessModule.withEnvironment(accessEnvironment),
        ],
      }),
    )
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true });
  app.useLogger(app.get(PinoLogger));
  applyHttpBoundary(app);
  await app.listen(0, '127.0.0.1');
  return { app, baseUrl: await app.getUrl() };
}

interface Sent {
  readonly cookie?: string | undefined;
  /** The address of the application unless told otherwise; `null` sends none. */
  readonly origin?: string | null;
  readonly body?: unknown;
}

/** What a page of the front sends, unless told otherwise. */
function requestInit(method: string, { cookie, origin = front, body }: Sent): RequestInit {
  const headers = new Headers();
  if (cookie !== undefined) {
    headers.set('cookie', cookie);
  }
  if (origin !== null) {
    headers.set('origin', origin);
  }
  if (body === undefined) {
    return { method, headers };
  }
  headers.set('content-type', 'application/json');
  return { method, headers, body: JSON.stringify(body) };
}

/**
 * The module of production over real HTTP, on in-memory ports. Called once per spec file, at its top
 * level: nestjs-pino keeps a single pino-http per process.
 */
export function aRunningAccess() {
  const doubles = new AccessDoubles();
  const log = aCapturedLog();
  let app: NestExpressApplication;
  let baseUrl = '';

  beforeAll(async () => {
    ({ app, baseUrl } = await startAccess(doubles, log));
  });

  afterAll(async () => {
    await app.close();
  });

  return {
    doubles,
    log,
    /** A redirection is handed back, not followed. */
    send: async (method: string, path: string, sent: Sent = {}) =>
      fetch(`${baseUrl}/api${path}`, { ...requestInit(method, sent), redirect: 'manual' }),
  };
}

/** The cookie a response leaves in the browser, without its attributes. */
export const cookieOf = (response: Response): string =>
  (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
