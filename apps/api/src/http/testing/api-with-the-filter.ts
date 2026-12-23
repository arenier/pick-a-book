import type { INestApplication, Type } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Logger as PinoLogger, LoggerModule } from 'nestjs-pino';
import { afterAll, beforeAll } from 'vitest';

import { buildLoggerOptions } from '../../logging/logger-options';
import { aCapturedLog } from '../../logging/testing/captured-log';
import { GlobalExceptionFilter } from '../global-exception.filter';

/**
 * The routes of `controller` behind the filter, one application for the whole file — nestjs-pino
 * keeps a single pino-http per process. It is wired as `main.ts` wires it: pino behind `useLogger`,
 * so the filter logs through it.
 */
export function aRunningApiWithTheFilter(controller: Type) {
  const log = aCapturedLog();
  let app: INestApplication;
  let baseUrl = '';

  beforeAll(async () => {
    const options = buildLoggerOptions({ nodeEnv: 'production', googleCloudProject: undefined });
    const moduleRef = await Test.createTestingModule({
      imports: [LoggerModule.forRoot({ pinoHttp: [options, log.stream] })],
      controllers: [controller],
    }).compile();
    app = moduleRef.createNestApplication({ bufferLogs: true });
    app.useLogger(app.get(PinoLogger));
    app.useGlobalFilters(new GlobalExceptionFilter(app.get(HttpAdapterHost)));
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  return {
    get: async (path: string) => fetch(`${baseUrl}${path}`),
    /** The ERROR lines that concern a path: what a route raised on purpose must not be among them. */
    errorLinesAbout: (path: string) =>
      log
        .lines()
        .filter((line) => line['severity'] === 'ERROR' && JSON.stringify(line).includes(path)),
  };
}
