import type { AuthorityId, CatalogQuery, CatalogRecordId } from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';
import { CatalogUnavailable } from '@pick-a-book/bibliography-domain';

const SRU_ENDPOINT = 'https://catalogue.bnf.fr/api/SRU';

/** Names the project, never a person (sensitive-data.md): the BnF asks callers to identify. */
const USER_AGENT = 'pick-a-book (open source)';

const SCHEMAS = { full: 'unimarcXchange', light: 'dublincore' } as const;

/** A CQL term between quotes, its quotes and backslashes escaped. */
const term = (value: string) => `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;

/**
 * The catalogue indexes authors by their full first names, and `all` asks for every word: an
 * initial (« D. Pennac », « J.-P. Sartre ») would only find records that hold a word « d ».
 */
const withoutInitials = (author: string) =>
  author
    .split(/\s+/u)
    .map((word) => word.replace(/^(?:\p{Letter}\.-?)+/u, ''))
    .filter((word) => word.length > 0 && !/^\p{Letter}(?:-\p{Letter})*$/u.test(word))
    .join(' ');

function sruUrl(query: string, recordSchema: string, maximumRecords: number): string {
  const parameters = new URLSearchParams({
    version: '1.2',
    operation: 'searchRetrieve',
    query,
    recordSchema,
    maximumRecords: String(maximumRecords),
  });
  return `${SRU_ENDPOINT}?${parameters.toString()}`;
}

/**
 * One query of the cascade, printed books only (`bib.doctype any "a"`). `undefined` when nothing is
 * left to ask, an author read as initials alone: the document type would match the whole catalogue.
 */
export function searchUrl(query: CatalogQuery): string | undefined {
  const author = query.author === undefined ? '' : withoutInitials(query.author);
  const clauses = [
    ...(query.title === undefined ? [] : [`bib.title all ${term(query.title)}`]),
    ...(author.length === 0 ? [] : [`bib.author all ${term(author)}`]),
  ];
  if (clauses.length === 0) {
    return undefined;
  }
  return sruUrl(
    [...clauses, 'bib.doctype any "a"'].join(' and '),
    SCHEMAS[query.format],
    query.maxRecords,
  );
}

/** The one record of an ARK, whole. */
export function recordUrl(id: CatalogRecordId): string {
  return sruUrl(`bib.persistentid any ${term(id.value)}`, SCHEMAS.full, 1);
}

/** The authority record numbered as the `$3` of a record's author zone. */
export function authorityUrl(id: AuthorityId): string {
  return sruUrl(`aut.recordid any ${term(id.value)}`, SCHEMAS.full, 1);
}

/**
 * The body of an SRU answer. A catalogue that does not answer, or answers that it cannot now
 * (429, 5xx), is `unavailable` and worth one more try; a request it refuses (4xx) is
 * `invalid_response`: the same request would be refused again.
 */
export async function fetchSru(
  transport: typeof globalThis.fetch,
  url: string,
  signal: AbortSignal,
): Promise<Result<string, CatalogUnavailable>> {
  try {
    const response = await transport(url, {
      signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/xml' },
    });
    if (response.status === 429 || response.status >= 500) {
      return err(new CatalogUnavailable('unavailable'));
    }
    if (!response.ok) {
      return err(new CatalogUnavailable('invalid_response'));
    }
    return ok(await response.text());
  } catch {
    // A network failure, or the caller's deadline aborting the request.
    return err(new CatalogUnavailable('unavailable'));
  }
}
