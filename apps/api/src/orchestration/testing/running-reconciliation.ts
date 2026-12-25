import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  InMemoryBookReconciliationRepository,
  InMemoryFullRecordRepository,
} from '@pick-a-book/bibliography-application/testing';
import type {
  AuthorityPort,
  BibliographicCatalogPort,
  BookComplementPort,
} from '@pick-a-book/bibliography-domain';
import {
  NoComplementAdapter,
  StubAuthorityAdapter,
} from '@pick-a-book/bibliography-infrastructure';
import { InMemoryShelfScanRepository } from '@pick-a-book/recognition-application/testing';
import { afterAll, beforeAll } from 'vitest';

import type { AnswersBooks } from './bind-doubles';
import { CapturedLogger } from './captured-logger';
import { CountingCatalog } from './counting-catalog';
import { startReconciliationApp } from './reconciliation-app';

/** A JPEG in a multipart form, as the photo of an upload. */
function aPhotoForm(): FormData {
  const form = new FormData();
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  form.append('photo', new Blob([jpeg], { type: 'image/jpeg' }), 'IMG_0001.jpg');
  return form;
}

/** The id out of a 201 body, proven rather than cast. */
function idOf(body: unknown): string {
  if (typeof body !== 'object' || body === null || !('id' in body) || typeof body.id !== 'string') {
    throw new TypeError(`no id in ${JSON.stringify(body)}`);
  }
  return body.id;
}

/**
 * Calls the API, each time from a source of its own: the limit by source is not what these specs
 * are about. `path` is said below `/api`.
 */
function aCaller(baseUrl: () => string) {
  let sourceCount = 0;
  return async (path: string, method: 'GET' | 'POST', body?: FormData) => {
    sourceCount += 1;
    return fetch(`${baseUrl()}/api${path}`, {
      method,
      headers: { 'x-forwarded-for': `203.0.113.${sourceCount}` },
      ...(body === undefined ? {} : { body }),
    });
  };
}

/** The routes of an upload, up to the card of one of its books. */
function routesOver(call: ReturnType<typeof aCaller>) {
  return {
    /** A photo uploaded, and the id the API gave it. */
    upload: async () => idOf(await (await call('/shelf-photos', 'POST', aPhotoForm())).json()),
    scan: async (id: string) => call(`/shelf-photos/${id}/scan`, 'POST'),
    reconcile: async (id: string) => call(`/shelf-photos/${id}/reconciliation`, 'POST'),
    read: async (id: string) => call(`/shelf-photos/${id}/reconciliation`, 'GET'),
    details: async (id: string, position: number | string) =>
      call(`/shelf-photos/${id}/books/${position}/details`, 'GET'),
    complement: async (id: string, position: number | string) =>
      call(`/shelf-photos/${id}/books/${position}/complement`, 'GET'),
  };
}

/**
 * The real `AppModule` over real HTTP, its ports on doubles that carry the adapters' rules: the
 * stub scanner, a catalogue chosen by the spec, the scans and the reconciliations in memory.
 * The adapters have their own specs, against Postgres and the recorded BnF answers. Excluded from
 * the app build (`tsconfig.app.json`). Called inside a `describe`.
 */
export function aRunningReconciliation(
  sources: {
    readonly catalog?: BibliographicCatalogPort;
    readonly authorities?: AuthorityPort;
    readonly bibliography?: AnswersBooks;
    readonly fullRecords?: InMemoryFullRecordRepository;
    readonly complements?: BookComplementPort;
  } = {},
  dailyScanLimit = 50,
) {
  const scans = new InMemoryShelfScanRepository();
  const reconciliations = new InMemoryBookReconciliationRepository();
  const fullRecords = sources.fullRecords ?? new InMemoryFullRecordRepository();
  const catalog = new CountingCatalog(sources.catalog);
  const authorities = sources.authorities ?? new StubAuthorityAdapter();
  const log = new CapturedLogger();
  let app: NestExpressApplication;
  let baseUrl = '';
  beforeAll(async () => {
    app = await startReconciliationApp(
      {
        scans,
        reconciliations,
        fullRecords,
        catalog,
        authorities,
        complements: sources.complements ?? new NoComplementAdapter(),
        bibliography: sources.bibliography,
      },
      dailyScanLimit,
    );
    app.useLogger(log);
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  const call = aCaller(() => baseUrl);

  return {
    scans,
    reconciliations,
    catalog,
    /** What the application logged, its request lines aside. */
    log,
    ...routesOver(call),
  };
}
