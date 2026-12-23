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

/** A word that may be a Roman numeral. One letter alone is not enough: « Malcolm X », « V ». */
const ROMAN_WORD = /(?<=^| )[ivx]{2,}(?= |$)/gu;

/**
 * The forms a title is compared under: as written, and without its initial article — « Cuisine
 * évasion » against « La Cuisine évasion » falls to 0.83 otherwise (research.md §5.1). Both are
 * kept because removing the article costs a short title its tolerance: « pest » against « peste »
 * is 0.8, « la pest » against « la peste » 0.875.
 */
export function comparableForms(title: string): string[] {
  const normalized = normalizeText(title);
  const withoutArticle = normalized.replace(INITIAL_ARTICLE, '');
  return withoutArticle === normalized ? [normalized] : [normalized, withoutArticle];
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
    titles.add(title.split(SUBTITLE_SEPARATOR)[0] ?? title);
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
  const readForms = comparableForms(segment);
  const readNumbers = numbersOf(readForms[0] ?? '');
  let best = 0;
  for (const recordTitle of recordTitles(record)) {
    const recordForms = comparableForms(recordTitle);
    if (numbersOf(recordForms[0] ?? '') !== readNumbers) {
      continue;
    }
    for (const read of readForms) {
      for (const recorded of recordForms) {
        best = Math.max(best, similarity(read, recorded));
      }
    }
  }
  return best;
}

/** Whether one of the record's titles writes this number. */
export function isNumberInTitle(number: number, record: CatalogRecord): boolean {
  return recordTitles(record).some((title) => numbersIn(normalizeText(title)).includes(number));
}

/** The numbers of a title, Arabic or Roman, as a key: equal keys, equal numbers, whatever their place. */
export function numbersOf(normalizedTitle: string): string {
  return numbersIn(normalizedTitle)
    .toSorted((left, right) => left - right)
    .join(' ');
}

function numbersIn(normalizedTitle: string): number[] {
  const roman = (normalizedTitle.match(ROMAN_WORD) ?? [])
    .map((word) => romanValue(word))
    .filter((value) => value !== undefined);
  return [...(normalizedTitle.match(NUMBER) ?? []).map(Number), ...roman];
}
