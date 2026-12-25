import { describe, expect, it } from 'vitest';

import { publicAddressOf } from './public-address';

/**
 * Firebase Hosting serves the site at two addresses, and Google brings a sign-in back to one alone
 * (specs/005-authentication, research.md §9).
 */
describe('publicAddressOf', () => {
  it('leads from the twin address to the public one, path, query and fragment included', () => {
    expect(publicAddressOf('https://a-site.firebaseapp.com/index.html?a=1#/historique/an-id')).toBe(
      'https://a-site.web.app/index.html?a=1#/historique/an-id',
    );
  });

  it.each([
    ['the public address', 'https://a-site.web.app/#/historique'],
    ['a development server', 'http://localhost:4200/'],
    ['a host that only looks like the twin', 'https://a-site.firebaseapp.com.example.test/'],
    ['another host that ends alike', 'https://notfirebaseapp.com/'],
  ])('leads nowhere from %s', (_where, href) => {
    expect(publicAddressOf(href)).toBeUndefined();
  });
});
