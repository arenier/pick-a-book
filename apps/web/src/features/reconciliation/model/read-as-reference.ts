import { normalizeText } from '@pick-a-book/shared-text-match';

import type { ReadBook, Reference } from './reconciled-book';

/**
 * Where a spine names several people. The dash only when spaced: « D. Pennac - J. Ferrandez »
 * names two, « Jean-Paul Sartre » one.
 */
const NAME_SEPARATOR = /\s+[-–—]\s+|\s*[/&,;]\s*|\s+et\s+/u;

/** Dates and qualifiers the catalogue writes after a name: « Hugo, Victor (1802-1885) ». */
const PARENTHESISED = /\([^)]*\)/u;

/**
 * Whether the spine reads as the reference form, so that showing the reading would only repeat it
 * (specs/003-bibliographic-reconciliation/spec.md FR-009). Case, accents and punctuation set
 * aside, and for an author the order of the name and its short forms: the catalogue writes
 * « Camus, Albert » where a spine says « Albert Camus », « A. Camus » or « CAMUS ».
 *
 * Stricter than the match that confirmed the book, on purpose: a pen name or a misread letter was
 * good enough to confirm it, and is what the reader has to see.
 */
export function readsAsReference(read: ReadBook, reference: Reference): boolean {
  return (
    sameTitle(read.title, reference.title) &&
    (read.author === undefined || namesAuthorsOf(reference, read.author))
  );
}

function sameTitle(read: string, reference: string): boolean {
  return (
    read.localeCompare(reference, 'fr', { sensitivity: 'base', ignorePunctuation: true }) === 0
  );
}

/** Whether every name read is an author of the record; the record may well name others. */
function namesAuthorsOf(reference: Reference, read: string): boolean {
  const forms = new Set(reference.authors.flatMap((author) => nameForms(author)));

  // As one name first: « Camus, Albert » is one person, though a comma may also part two.
  if (forms.has(normalizeText(read))) {
    return true;
  }
  const names = read.split(NAME_SEPARATOR).filter((name) => name !== '');

  return names.length > 0 && names.every((name) => forms.has(normalizeText(name)));
}

/**
 * The ways a spine writes a catalogue name « Surname, First names »: the surname alone, or with the
 * first names or their initials, in either order.
 */
function nameForms(catalogueName: string): string[] {
  const name = catalogueName.split(PARENTHESISED).join(' ');
  const comma = name.indexOf(',');
  if (comma === -1) {
    return [normalizeText(name)];
  }
  const surname = normalizeText(name.slice(0, comma));
  const firstNames = normalizeText(name.slice(comma + 1));
  const initials = firstNames
    .split(' ')
    .map((firstName) => firstName.charAt(0))
    .join(' ');

  return [
    surname,
    `${firstNames} ${surname}`,
    `${surname} ${firstNames}`,
    `${initials} ${surname}`,
    `${surname} ${initials}`,
  ];
}
