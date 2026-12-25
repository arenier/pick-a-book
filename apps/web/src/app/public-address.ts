const TWIN = /\.firebaseapp\.com$/u;

/**
 * The public address of a page opened on the twin that Firebase Hosting serves beside it, or
 * `undefined` for a page that is where it should be. Hosting has no setting to close the twin, and
 * a sign-in started there would be refused: its origin is not the one the API knows.
 */
export function publicAddressOf(href: string): string | undefined {
  const url = new URL(href);
  if (!TWIN.test(url.hostname)) {
    return undefined;
  }
  url.hostname = url.hostname.replace(TWIN, '.web.app');

  return url.href;
}
