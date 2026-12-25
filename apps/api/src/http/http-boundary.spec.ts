import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { applyHttpBoundary } from './http-boundary';
import { errorBodyOf } from './testing/error-body';

@Controller('ping')
class PingController {
  @Get()
  ping(): { readonly pong: true } {
    return { pong: true };
  }

  @Get('broken')
  broken(): never {
    throw new Error('a bug');
  }
}

const front = 'https://front.run.app';

/** The API hardened as `main.ts` hardens it, on an ephemeral port. Called inside a `describe`. */
function aHardenedApi() {
  let app: NestExpressApplication;
  let baseUrl = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [PingController] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    applyHttpBoundary(app, { webOrigin: front });
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  return async (init: RequestInit = {}, path = '/api/ping') => fetch(`${baseUrl}${path}`, init);
}

// ADR 0016: the front and the API share one address, which relays `/api` alone to the API.
describe('applyHttpBoundary, prefix', () => {
  const request = aHardenedApi();

  it('serves the routes under /api', async () => {
    expect((await request({}, '/api/ping')).status).toBe(200);
  });

  it('serves nothing at the root', async () => {
    expect((await request({}, '/ping')).status).toBe(404);
  });
});

// A photo is served in the type its sender declared (docs/tech-debt): a browser that guessed another
// could run what it holds.
describe('applyHttpBoundary, types', () => {
  const request = aHardenedApi();

  it.each(['/api/ping', '/api/nowhere'])('has no browser guess the type of %s', async (path) => {
    const response = await request({}, path);

    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });
});

// specs/005-authentication, FR-016: an answer kept by the browser or by the shared address would
// outlive the session that was allowed to read it.
describe('applyHttpBoundary, cache', () => {
  const request = aHardenedApi();

  it.each([
    { answer: 'a success', path: '/api/ping', status: 200 },
    { answer: 'an unknown route', path: '/api/nowhere', status: 404 },
    { answer: 'a failure nobody expected', path: '/api/ping/broken', status: 500 },
  ])('lets nobody keep $answer', async ({ path, status }) => {
    const response = await request({}, path);

    expect(response.status).toBe(status);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });
});

// A front served from another origin than the API, as the one of the old address still is. A browser asks first — the
// preflight — and only sends the call if the answer names its origin.
describe('applyHttpBoundary, CORS', () => {
  const request = aHardenedApi();

  const preflight = async (origin: string) =>
    request({
      method: 'OPTIONS',
      headers: { origin, 'access-control-request-method': 'POST' },
    });

  it('lets the configured origin through its preflight', async () => {
    const response = await preflight(front);

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(front);
  });

  // `Retry-After` is not in the list a browser lets a cross-origin script read: the front, on
  // another origin, only sees it if the API names it.
  it('lets the front read Retry-After on a call it made', async () => {
    const response = await request({ headers: { origin: front } });

    expect(response.headers.get('access-control-expose-headers')).toBe('Retry-After');
  });

  it('answers the preflight of any other origin without naming it', async () => {
    const response = await preflight('https://evil.example');

    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('names the configured origin on the call itself', async () => {
    const response = await request({ headers: { origin: front } });

    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe(front);
  });
});

describe('applyHttpBoundary, exceptions', () => {
  const request = aHardenedApi();

  // The uniform body has a timestamp and a path, which Nest's own answer never carries: seeing
  // them proves the global filter is registered, not merely that the route is unknown.
  it('registers the global filter: an unknown route answers in the uniform shape', async () => {
    const response = await request({}, '/api/nowhere');

    expect(response.status).toBe(404);
    const { statusCode, path, timestamp } = await errorBodyOf(response);
    expect({ statusCode, path }).toStrictEqual({ statusCode: 404, path: '/api/nowhere' });
    expect(new Date(timestamp).toISOString()).toBe(timestamp);
  });
});
