import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { movedPage } from './moved-page.js';

const page = movedPage('https://a-site.web.app');

/** Where the script of the page leads a browser that opened it with `hash`. */
function destinationWith(hash: string): string | undefined {
  const script = /<script>(?<source>[\s\S]*?)<\/script>/u.exec(page)?.groups?.['source'];
  let destination: string | undefined;
  const location = {
    hash,
    replace: (url: string) => {
      destination = url;
    },
  };
  runInNewContext(script ?? '', { location });

  return destination;
}

// specs/005-authentication, FR-017: a bookmark of the old address still arrives.
describe('movedPage', () => {
  it('leads to the same screen at the new address', () => {
    expect(destinationWith('#/historique/an-id')).toBe('https://a-site.web.app/#/historique/an-id');
  });

  it('leads to the home screen without a fragment', () => {
    expect(destinationWith('')).toBe('https://a-site.web.app/');
  });

  it('shows the new address to a browser that runs no script', () => {
    expect(page).toContain('<a href="https://a-site.web.app/">https://a-site.web.app/</a>');
  });

  it.each(['http://a-site.web.app', 'https://a-site.web.app/path', '"><script>', ''])(
    'refuses %j, which is not an origin',
    (origin) => {
      expect(() => movedPage(origin)).toThrow('is not an https origin');
    },
  );
});
