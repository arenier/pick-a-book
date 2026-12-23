import { normalizeText, similarity } from '@pick-a-book/shared-text-match';

import type { CatalogRecord, RecordAuthor } from './catalog-record.js';

/**
 * The rejected forms of authority records — transliterations, pen names, variants of a first
 * name — keyed by the authority's identifier (`AuthorityId.value`). The application fills it only
 * for the records that need it (research.md §5.4).
 */
export type RejectedForms = ReadonlyMap<string, readonly string[]>;

/** Dates and qualifiers the catalogue writes after a name: « Hugo, Victor (1802-1885) ». */
const PARENTHESISED = /\([^)]*\)/gu;

/**
 * The forms a catalogue name is recognised by (research.md §5.2): both orders of the name, the
 * surname alone, and the first names cut to their initials (« A. Camus », « J.-P. Sartre »).
 */
export function nameForms(catalogueName: string): string[] {
  const name = catalogueName.replaceAll(PARENTHESISED, ' ');
  const comma = name.indexOf(',');
  if (comma === -1) {
    const whole = normalizeText(name);
    const surname = whole.split(' ').at(-1) ?? whole;
    return [...new Set([whole, surname])];
  }

  const surname = normalizeText(name.slice(0, comma));
  const firstNames = normalizeText(name.slice(comma + 1));
  if (firstNames.length === 0) {
    return [surname];
  }
  const initials = firstNames
    .split(' ')
    .map((firstName) => firstName.charAt(0))
    .join(' ');
  return [
    `${firstNames} ${surname}`,
    `${surname} ${firstNames}`,
    surname,
    `${initials} ${surname}`,
    `${surname} ${initials}`,
  ];
}

/**
 * How well one name read on a spine matches one author of a record, in [0, 1]: the best
 * `similarity` over the forms of the author's name and of the rejected forms of their authority.
 */
export function nameScore(
  readName: string,
  author: RecordAuthor,
  rejectedForms: RejectedForms = new Map(),
): number {
  const names = [author.name];
  if (author.authorityId !== undefined) {
    names.push(...(rejectedForms.get(author.authorityId.value) ?? []));
  }
  let best = 0;
  for (const name of names) {
    for (const form of nameForms(name)) {
      best = Math.max(best, similarity(readName, form));
    }
  }
  return best;
}

/**
 * How well one name read on a spine matches the authors of a record, in [0, 1]: the best
 * `nameScore` over every author, main and secondary — an illustrator read on a comic's spine is
 * an author of the book. 0 when the record names nobody.
 */
export function authorScore(
  readName: string,
  record: CatalogRecord,
  rejectedForms: RejectedForms = new Map(),
): number {
  return Math.max(0, ...record.authors.map((author) => nameScore(readName, author, rejectedForms)));
}
