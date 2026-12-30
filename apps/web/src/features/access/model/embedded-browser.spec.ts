import { describe, expect, it } from 'vitest';

import { isEmbeddedBrowser } from './embedded-browser';

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15';

describe('isEmbeddedBrowser', () => {
  it.each([
    ['an Android web view', `${ANDROID}; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0 Mobile`],
    ['Facebook', `${IPHONE} (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/530.0]`],
    ['Instagram', `${IPHONE} (KHTML, like Gecko) Mobile/15E148 Instagram 390.0`],
    ['LinkedIn', `${IPHONE} (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.31`],
  ])('recognises %s', (_name, userAgent) => {
    expect(isEmbeddedBrowser(userAgent)).toBe(true);
  });

  it.each([
    ['Chrome on Android', `${ANDROID}) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36`],
    ['Safari on an iPhone', `${IPHONE} (KHTML, like Gecko) Version/18.5 Mobile Safari/604.1`],
    // It looks like a web view, but Google lets it sign in.
    ['the application on the home screen of an iPhone', `${IPHONE} (KHTML, like Gecko) Mobile`],
  ])('does not take %s for one', (_name, userAgent) => {
    expect(isEmbeddedBrowser(userAgent)).toBe(false);
  });
});
