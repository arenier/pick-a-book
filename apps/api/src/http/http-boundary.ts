import { HttpAdapterHost } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import type { Environment } from '../config/environment';
import { GlobalExceptionFilter } from './global-exception.filter';
import type { HeaderWritable } from './writable-response';

/**
 * What the shared address relays to the API (ADR 0016): every route lives under it, the health
 * endpoint included.
 */
const API_PREFIX = 'api';

/** Nothing here is for a shared cache, and nothing outlives the session that could read it. */
const PRIVATE_BY_DEFAULT = 'private, no-store';

/**
 * Hardens the HTTP boundary of the API: what holds for every route, and so belongs to no
 * controller (ADR 0003: the app assembles, it carries no rule).
 *
 * - the prefix every route is under;
 * - `Cache-Control`, private and never kept unless a route says better, and `nosniff`: written before
 *   the routing, so that a 404, a refusal or a failure carries them too;
 * - CORS — for a front served from another origin than the API. The shared address has no use for
 *   it, but the front of the old address still runs until the new one is published. The origin
 *   comes from the validated configuration, never from `process.env` read again;
 * - the global exception filter, the net for anything a route did not answer itself;
 * - `trust proxy`, so that a request's source is the client Cloud Run saw and not Cloud Run: the
 *   limit by source counts it (specs/002-upload-history, research.md §9).
 *
 * Its own function rather than lines of `main.ts`, so that the specs boot the very wiring
 * production boots.
 */
export function applyHttpBoundary(
  app: NestExpressApplication,
  environment: Pick<Environment, 'webOrigin'>,
): void {
  app.setGlobalPrefix(API_PREFIX);
  app.use((_request: unknown, response: HeaderWritable, next: () => void) => {
    response.setHeader('Cache-Control', PRIVATE_BY_DEFAULT);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  // Express tags every JSON answer by default: on an answer that nobody keeps, a tag is of no use.
  app.set('etag', false);
  // A list, even of one: `cors` names an origin in its answer only when the request comes from
  // one of them, where a bare string would be echoed to every caller — and a preflight from
  // elsewhere then gets no `Access-Control-Allow-Origin` at all, which is a refusal.
  // `Retry-After` is exposed: the browser hides it from a cross-origin script otherwise, and the
  // 429 of the contract promises it (specs/002-upload-history, contracts §Erreurs communes).
  app.enableCors({ origin: [environment.webOrigin], exposedHeaders: ['Retry-After'] });
  // One hop: Cloud Run's front end appends the address it saw as the LAST entry of
  // `X-Forwarded-For`, which a client cannot forge — it only writes the entries on the left.
  // Trusting more hops would let a forged entry become the source. Without a proxy (local, the
  // specs), the source is the address of the socket. To confirm on a deployed revision.
  app.set('trust proxy', 1);
  app.useGlobalFilters(new GlobalExceptionFilter(app.get(HttpAdapterHost)));
}
