import { describe, expect, it } from 'vitest';

import { signInNoticeIn, withoutSignInNotice } from './sign-in-notice';

// specs/005-authentication/contracts/access-api.md: what the return from Google says of a sign-in.
describe('signInNoticeIn', () => {
  it.each(['refused', 'unavailable', 'expired', 'failed'])('reads « %s »', (notice) => {
    expect(signInNoticeIn(`https://app.example.test/?signin=${notice}#/historique`)).toBe(notice);
  });

  it.each([
    ['nothing was said', 'https://app.example.test/#/'],
    ['the value is not one of the contract', 'https://app.example.test/?signin=welcome#/'],
    ['the value is empty', 'https://app.example.test/?signin=#/'],
    ['it only stands in the fragment', 'https://app.example.test/#/?signin=refused'],
  ])('reads nothing when %s', (_when, href) => {
    expect(signInNoticeIn(href)).toBeUndefined();
  });
});

describe('withoutSignInNotice', () => {
  it('takes the notice out of the address, and keeps the page', () => {
    expect(
      withoutSignInNotice('https://app.example.test/?signin=refused&from=mail#/historique'),
    ).toBe('https://app.example.test/?from=mail#/historique');
  });

  it('leaves no question mark behind', () => {
    expect(withoutSignInNotice('https://app.example.test/?signin=expired#/')).toBe(
      'https://app.example.test/#/',
    );
  });
});
