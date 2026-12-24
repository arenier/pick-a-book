import {
  ComplementUnavailable,
  type BookComplementPort,
  type CatalogRecord,
  type ComplementVolume,
} from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';
import { z } from 'zod';

import { plainTextOf } from './plain-text.js';

const ENDPOINT = 'https://www.googleapis.com/books/v1/volumes';

/** What the card shows or the matching compares, and nothing else: not even the identifier. */
const FIELDS =
  'items/volumeInfo(title,subtitle,authors,description,language,imageLinks/thumbnail,infoLink)';

const volumeInfo = z.object({
  title: z.string(),
  subtitle: z.string().optional(),
  authors: z.array(z.string()).default([]),
  description: z.string().optional(),
  language: z.string().optional(),
  imageLinks: z.object({ thumbnail: z.string().optional() }).optional(),
  infoLink: z.string().optional(),
});
/** A search with no result has no `items` at all. */
const answer = z.object({ items: z.array(z.object({ volumeInfo })).default([]) });

/**
 * Google Books, which completes a book the BnF does not sum up (ADR 0014, specs/004 research.md
 * §7). Nothing it answers is kept nor logged: its terms forbid it.
 */
export class GoogleBooksComplementAdapter implements BookComplementPort {
  /** `transport` is injected so that the specs answer by hand (adapters.md). */
  constructor(
    private readonly apiKey: string,
    private readonly transport: typeof globalThis.fetch = globalThis.fetch,
  ) {}

  async find(
    record: CatalogRecord,
    signal: AbortSignal,
  ): Promise<Result<readonly ComplementVolume[], ComplementUnavailable>> {
    const body = await this.search(searchUrl(record), signal);
    if (!body.ok) {
      return body;
    }
    const parsed = answer.safeParse(body.value);
    return parsed.success
      ? ok(parsed.data.items.map((item) => toVolume(item.volumeInfo)))
      : err(new ComplementUnavailable('invalid_response'));
  }

  private async search(
    url: string,
    signal: AbortSignal,
  ): Promise<Result<unknown, ComplementUnavailable>> {
    let text: string;
    try {
      const response = await this.transport(url, {
        signal,
        headers: { 'X-Goog-Api-Key': this.apiKey, Accept: 'application/json' },
      });
      if (!response.ok) {
        return err(new ComplementUnavailable(causeOf(response.status)));
      }
      text = await response.text();
    } catch {
      // A network failure, or the caller's deadline aborting the request.
      return err(new ComplementUnavailable('unavailable'));
    }
    try {
      const body: unknown = JSON.parse(text);
      return ok(body);
    } catch {
      return err(new ComplementUnavailable('invalid_response'));
    }
  }
}

/**
 * Free text rather than `intitle:` and `inauthor:`, which Google Books answers wrongly (ADR 0014).
 */
function searchUrl({ title, authors, context }: CatalogRecord): string {
  const author = authors.find(({ role }) => role === 'main')?.name.replaceAll(/\([^)]*\)/gu, '');
  const parameters = new URLSearchParams({
    q: [title, context.volume, author?.trim()].filter((term) => term !== undefined).join(' '),
    // The first ones change with the server that asks: the right volume may come far down.
    maxResults: '20',
    printType: 'books',
    fields: FIELDS,
  });
  return `${ENDPOINT}?${parameters.toString()}`;
}

function causeOf(status: number) {
  if (status === 429) {
    return 'quota';
  }
  return status >= 500 ? 'unavailable' : 'refused';
}

function toVolume(info: z.infer<typeof volumeInfo>): ComplementVolume {
  const { title, subtitle, authors, description, language, imageLinks, infoLink } = info;
  return {
    title,
    ...(subtitle === undefined ? {} : { subtitle }),
    authors,
    ...(description === undefined ? {} : { summary: plainTextOf(description) }),
    ...(imageLinks?.thumbnail === undefined ? {} : { coverUrl: inHttps(imageLinks.thumbnail) }),
    ...(infoLink === undefined ? {} : { link: inHttps(infoLink) }),
    ...(language === undefined ? {} : { language }),
  };
}

/** Google Books still writes `http` addresses, which it serves in https as well. */
const inHttps = (address: string) => address.replace(/^http:/u, 'https:');
