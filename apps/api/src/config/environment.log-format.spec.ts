import { describe, expect, it } from 'vitest';

import { loadEnvironment } from './environment';

const complete = {
  DATABASE_URL: 'postgresql://user:secret@db.example.com/neondb?sslmode=require',
  BUCKET_NAME: 'pick-a-book-photos',
} satisfies NodeJS.ProcessEnv;

/** Loads a complete environment, with `overrides` applied on top. */
const load = (overrides: NodeJS.ProcessEnv = {}) => loadEnvironment({ ...complete, ...overrides });

describe('loadEnvironment, LOG_FORMAT', () => {
  it('prints for a person in development, and JSON elsewhere', () => {
    expect(load({ NODE_ENV: 'development' }).logFormat).toBe('pretty');
    expect(load({ NODE_ENV: 'test' }).logFormat).toBe('json');
  });

  // Regression: the API image leaves `pino-pretty` out, and `docker compose up` runs it in
  // development. Tied to NODE_ENV alone, the format stopped the API at boot.
  it('writes JSON in development when asked to', () => {
    expect(load({ NODE_ENV: 'development', LOG_FORMAT: 'json' }).logFormat).toBe('json');
  });

  it('treats a blank value as absent', () => {
    expect(load({ NODE_ENV: 'development', LOG_FORMAT: '  ' }).logFormat).toBe('pretty');
  });

  it('rejects an unknown format, naming the variable', () => {
    expect(() => load({ LOG_FORMAT: 'xml' })).toThrow(/LOG_FORMAT is "xml"/u);
  });
});
