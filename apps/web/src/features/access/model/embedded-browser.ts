/** `; wv)` is the mark of an Android web view; the others name the application that embeds one. */
const EMBEDDED =
  /; wv\)|\bFBAN\/|\bFBAV\/|Instagram|LinkedInApp|Snapchat|musical_ly|BytedanceWebview/u;

/**
 * Whether a page is open inside another application, where Google refuses to sign anyone in. Only
 * the browsers known for it: the rest, wrongly named, would send a user away from one that works.
 */
export function isEmbeddedBrowser(userAgent: string): boolean {
  return EMBEDDED.test(userAgent);
}
