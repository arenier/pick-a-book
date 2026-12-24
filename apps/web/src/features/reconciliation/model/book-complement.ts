/**
 * What Google Books brings to a card (specs/004-bibliographic-enrichment,
 * contracts/book-card-api.md §2): a local copy of the contract, on purpose (`fix-twins.md`).
 * Never kept beyond the open card (FR-011).
 */
export interface BookComplement {
  /** Plain text, shown whole and as it is. */
  readonly summary: string;
  readonly coverUrl?: string;
  /** The page of the book on Google Books. */
  readonly link: string;
  /** The language of the volume, as a tag: what its summary is read aloud in. */
  readonly language?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isHttps = (value: unknown): boolean =>
  typeof value === 'string' && value.startsWith('https://');

const isLanguageTag = (value: unknown): boolean =>
  typeof value === 'string' && /^[a-z]{2,3}(?:-[a-z\d]{2,8})*$/iu.test(value);

/** Whether a parsed JSON value is the complement of the contract: whole, or not at all. */
export function isWireBookComplement(value: unknown): value is BookComplement {
  return (
    isRecord(value) &&
    typeof value['summary'] === 'string' &&
    value['summary'].trim() !== '' &&
    (value['coverUrl'] === undefined || isHttps(value['coverUrl'])) &&
    isHttps(value['link']) &&
    (value['language'] === undefined || isLanguageTag(value['language']))
  );
}

/** Rebuilt field by field: what the guard did not look at stays out. */
export function toBookComplement(complement: BookComplement): BookComplement {
  const { summary, coverUrl, link, language } = complement;

  return {
    summary,
    ...(coverUrl === undefined ? {} : { coverUrl }),
    link,
    ...(language === undefined ? {} : { language }),
  };
}
