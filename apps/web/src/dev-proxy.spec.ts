import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiProxy } from './dev-proxy';

/**
 * In production, the shared address relays `/api` to the API (ADR 0016). In development, Vite does:
 * the front asks the same relative path everywhere.
 */
describe('apiProxy', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('relays /api to the API of the machine by default', () => {
    expect(apiProxy({})).toStrictEqual({ '/api/': { target: 'http://localhost:3000' } });
  });

  it('relays /api to the API it is told, one per worktree or container', () => {
    expect(apiProxy({ API_PROXY_TARGET: 'http://api:3000' })).toStrictEqual({
      '/api/': { target: 'http://api:3000' },
    });
  });
});
