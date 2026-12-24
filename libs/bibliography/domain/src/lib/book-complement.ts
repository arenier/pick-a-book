/**
 * What a complement source answers about one volume, before anything says it is the right book.
 * Never stored, in any form (specs/004-bibliographic-enrichment, FR-011).
 */
export interface ComplementVolume {
  readonly title: string;
  readonly subtitle?: string;
  readonly authors: readonly string[];
  readonly summary?: string;
  readonly coverUrl?: string;
  /** Where the source shows the book. */
  readonly link?: string;
}

/** What the card shows of a complement source, word for word (FR-012, FR-013). */
export interface BookComplement {
  readonly summary: string;
  readonly coverUrl?: string;
  readonly link: string;
}

/**
 * What a volume brings to the card, or `undefined`: without a summary there is nothing to
 * complete, and without a link its terms forbid showing it. The browser loads both addresses:
 * only https is let through.
 */
export function bookComplementOf(volume: ComplementVolume): BookComplement | undefined {
  const { summary, coverUrl, link } = volume;
  if (summary === undefined || summary.trim().length === 0 || !isHttps(link)) {
    return undefined;
  }
  return { summary, ...(isHttps(coverUrl) ? { coverUrl } : {}), link };
}

function isHttps(address: string | undefined): address is string {
  return address !== undefined && URL.parse(address)?.protocol === 'https:';
}
