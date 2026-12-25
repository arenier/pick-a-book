import { describe, expect, it } from 'vitest';

import { siteConfiguration } from './site-configuration.js';

const configuration = siteConfiguration({ name: 'an-api', region: 'europe-west1' });

const globs: Record<string, RegExp> = { '**': /^/u, '/assets/**': /^\/assets\/.+/u };

/** The headers the rules give one path: those of every rule it matches. */
function headersOf(path: string): Record<string, string> {
  const matching = configuration.headers.filter((rule) =>
    ('regex' in rule ? new RegExp(rule.regex, 'u') : globs[rule.glob]).test(path),
  );

  return Object.fromEntries(matching.flatMap((rule) => Object.entries(rule.headers)));
}

describe('siteConfiguration', () => {
  it('relays /api to the Cloud Run service', () => {
    expect(configuration.rewrites).toStrictEqual([
      { glob: '/api/**', run: { serviceId: 'an-api', region: 'europe-west1' } },
    ]);
  });

  // Their names carry a hash of their content: a new content is a new name.
  it('lets a browser keep the hashed files for a year', () => {
    expect(headersOf('/assets/index-abc.js')['Cache-Control']).toBe(
      'public, max-age=31536000, immutable',
    );
  });

  it.each(['/', '/index.html'])(
    'has the page asked again at %s, which names those files',
    (path) => {
      expect(headersOf(path)['Cache-Control']).toBe('no-cache');
    },
  );

  it.each(['/', '/assets/index-abc.js', '/favicon.ico', '/api/health'])(
    'lets no other site frame %s, nor a browser guess its type',
    (path) => {
      const headers = headersOf(path);

      expect(headers['Content-Security-Policy']).toBe("frame-ancestors 'none'");
      expect(headers['X-Content-Type-Options']).toBe('nosniff');
    },
  );
});
