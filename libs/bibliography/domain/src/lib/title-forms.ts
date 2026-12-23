import { normalizeText, similarity } from '@pick-a-book/shared-text-match';

import type { CatalogRecord } from './catalog-record.js';
import { romanValue } from './roman-numeral.js';

/**
 * Initial articles, after `normalizeText` has turned « L' » into « l ». A fixed rule of reading,
 * not a setting (data-model.md §MatchingSettings).
 */
const INITIAL_ARTICLE = /^(?:le|la|les|l|un|une|des|the|a|an) (?=\S)/u;

/** Where a record title gives way to its subtitle or its statement of responsibility. */
const SUBTITLE_SEPARATOR = /\s+[:/]\s+/u;

const NUMBER = /\d+/gu;

/**
 * A word that may be a Roman numeral, a century's ordinal included: « XVe », « XVème ». One letter
 * alone is not enough: « Malcolm X », « V ». « Vie » is the word before it is the sixth.
 */
const ROMAN_WORD = /(?<=^| )(?!vie(?: |$))([ivx]{2,})(?:e|eme)?(?= |$)/gu;

/**
 * The forms a title is compared under: as written, and without its initial article — « Cuisine
 * évasion » against « La Cuisine évasion » falls to 0.83 otherwise (research.md §5.1). Both are
 * kept because removing the article costs a short title its tolerance: « pest » against « peste »
 * is 0.8, « la pest » against « la peste » 0.875.
 */
export function comparableForms(title: string): string[] {
  const normalized = normalizeText(title);
  const bare = withoutArticle(title);
  return bare === normalized ? [normalized] : [normalized, bare];
}

/** A title normalised, its initial article left out. */
export function withoutArticle(title: string): string {
  return normalizeText(title).replace(INITIAL_ARTICLE, '');
}

/** A title cut before its first « : » or « / ». */
export function withoutSubtitle(title: string): string {
  return title.split(SUBTITLE_SEPARATOR)[0] ?? title;
}

/**
 * The titles a record can be recognised by (research.md §5.2): the title proper, the title with
 * its complement, and each of them cut before its first « : » or « / ».
 */
export function recordTitles(record: CatalogRecord): string[] {
  const whole = [record.title];
  if (record.titleComplement !== undefined) {
    whole.push(`${record.title} ${record.titleComplement}`);
  }
  const titles = new Set<string>();
  for (const title of whole) {
    titles.add(title);
    titles.add(withoutSubtitle(title));
  }
  return [...titles];
}

/**
 * How well a read title, or one segment of it, matches a record's title, in [0, 1]: the best
 * `similarity` over the forms of both sides.
 *
 * A form whose numbers differ from the reading's never matches: « 17 lunes » and « 18 lunes »
 * are 0.875 alike by edit distance, « Louis XVI » and « Louis XVII » 0.9, and are two books
 * (ADR 0014, research.md §5.6).
 */
export function titleScore(segment: string, record: CatalogRecord): number {
  const comparable = recordTitles(record).filter((title) => haveSameNumbers(title, segment));
  return Math.max(0, ...comparable.map((title) => formsSimilarity(segment, title)));
}

/**
 * How alike two texts are under their title forms, in [0, 1], whatever their numbers: a segment and
 * the series or collection that may explain it, the titles of two records.
 */
export function formsSimilarity(left: string, right: string): number {
  let best = 0;
  for (const leftForm of comparableForms(left)) {
    for (const rightForm of comparableForms(right)) {
      best = Math.max(best, similarity(leftForm, rightForm));
    }
  }
  return best;
}

/** Whether two titles hold the same numbers: two that differ by one are two books. */
export function haveSameNumbers(left: string, right: string): boolean {
  return numbersOf(left) === numbersOf(right);
}

/** The numbers of a title, Arabic or Roman, as a key: equal keys, equal numbers, whatever their place. */
function numbersOf(title: string): string {
  return numbersIn(normalizeText(title))
    .toSorted((left, right) => left - right)
    .join(' ');
}

function numbersIn(normalizedTitle: string): number[] {
  const roman = [...normalizedTitle.matchAll(ROMAN_WORD)]
    .map(([, numeral = '']) => romanValue(numeral))
    .filter((value) => value !== undefined);
  return [...(normalizedTitle.match(NUMBER) ?? []).map(Number), ...roman];
}
