import { describe, expect, it } from 'vitest';

import { InvalidEnvironment, loadEnvironment } from './environment';

/** A production environment that boots: each test spoils the variable it is about. */
const production = {
  DATABASE_URL: 'postgresql://user:secret@db.example.com/neondb?sslmode=require',
  BUCKET_NAME: 'pick-a-book-photos',
  NODE_ENV: 'production',
  WEB_ORIGIN: 'https://front.run.app',
  SHELF_SCANNER_PROVIDER: 'gemini',
  GEMINI_API_KEY: 'gemini-key',
  BIBLIOGRAPHIC_CATALOG_PROVIDER: 'bnf',
  SIGN_IN_PROVIDER: 'google',
  GOOGLE_OAUTH_CLIENT_ID: 'a-client',
  GOOGLE_OAUTH_CLIENT_SECRET: 'a-client-secret',
  ALLOWED_ACCOUNTS: 'lectrice@example.test',
} satisfies NodeJS.ProcessEnv;

/** Loads the production environment, with `overrides` applied on top. */
const load = (overrides: NodeJS.ProcessEnv = {}) =>
  loadEnvironment({ ...production, ...overrides });

describe('loadEnvironment, WEB_ORIGIN in production', () => {
  // Only the deployment knows the address of the application: with a wrong one, every request that
  // changes something would be refused, and Google would bring the user back elsewhere. The boot
  // fails instead, naming the variable, like any other required one.
  it('requires WEB_ORIGIN in production, naming it', () => {
    expect(() => load({ WEB_ORIGIN: undefined })).toThrow(InvalidEnvironment);
    expect(() => load({ WEB_ORIGIN: undefined })).toThrow(/WEB_ORIGIN is required/u);
  });

  // ADR 0017: the cookie of a session is `Secure`, which an address in http would have it lose.
  it('refuses an address in http, where a session would travel in clear', () => {
    expect(() => load({ WEB_ORIGIN: 'http://front.run.app' })).toThrow(
      /WEB_ORIGIN must be an https:\/\/ origin in production/u,
    );
  });

  it('accepts WEB_ORIGIN in production when it is set', () => {
    expect(load().webOrigin).toBe('https://front.run.app');
  });
});

// The stub answers every photo with the same made-up books: nothing on the screen tells them from a
// real reading.
describe('loadEnvironment, the shelf scanner in production', () => {
  it('refuses to start with the stub scanner', () => {
    expect(() => load({ SHELF_SCANNER_PROVIDER: 'stub' })).toThrow(
      /SHELF_SCANNER_PROVIDER must be "gemini" or "qwen" in production — it is "stub"/u,
    );
  });

  it.each([
    ['absent', undefined],
    ['blank', '   '],
  ])('refuses to start when the scanner is %s, saying that none is set', (_case, provider) => {
    expect(() => load({ SHELF_SCANNER_PROVIDER: provider })).toThrow(
      /SHELF_SCANNER_PROVIDER is required in production and is not set/u,
    );
  });

  it.each([
    ['gemini', { GEMINI_API_KEY: 'a-key' }],
    ['qwen', { OPENROUTER_API_KEY: 'a-key' }],
  ])('starts with %s and its key', (provider, key) => {
    expect(load({ ...key, SHELF_SCANNER_PROVIDER: provider }).shelfScanner).toStrictEqual({
      provider,
      apiKey: 'a-key',
    });
  });
});

// A verdict is kept for good (FR-014): one the stub gave would outlive the fix of the configuration.
describe('loadEnvironment, the bibliographic catalogue in production', () => {
  it.each([
    ['stub', { BIBLIOGRAPHIC_CATALOG_PROVIDER: 'stub' }],
    ['offline', { BIBLIOGRAPHIC_CATALOG_PROVIDER: 'offline' }],
  ])('refuses to start with the catalogue %s', (_case, catalogue) => {
    expect(() => load(catalogue)).toThrow(
      /BIBLIOGRAPHIC_CATALOG_PROVIDER must be "bnf" in production/u,
    );
  });

  it('refuses to start without a catalogue, saying that none is set', () => {
    expect(() => load({ BIBLIOGRAPHIC_CATALOG_PROVIDER: undefined })).toThrow(
      /BIBLIOGRAPHIC_CATALOG_PROVIDER is required in production and is not set/u,
    );
  });

  it('starts with the BnF', () => {
    expect(load().bibliographicCatalog).toStrictEqual({ provider: 'bnf' });
  });
});

// `pino-pretty` is not in the image: any other default would stop production at boot.
describe('loadEnvironment, the logs in production', () => {
  it('writes JSON with nothing configured', () => {
    expect(load().logFormat).toBe('json');
  });
});
