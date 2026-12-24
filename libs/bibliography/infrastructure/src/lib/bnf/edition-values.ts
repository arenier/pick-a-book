import { Price, type Currency } from '@pick-a-book/bibliography-domain';

// What cataloguers wrote by hand, read back: specs/004-bibliographic-enrichment, research.md §4.
// Each function answers `undefined` to what it does not recognise, never a guess.

/** « DL 2010 », « impr. 2007 », « 5757 [1997] »: the first number from 1400 to 2100. */
export function yearIn(text: string): number | undefined {
  const digits = /(?<!\d)(?:1[4-9]\d{2}|20\d{2}|2100)(?!\d)/u.exec(text)?.[0];
  return digits === undefined ? undefined : Number(digits);
}

/** « In-16, » before a page count: its number would pass for the first of a list. */
const SHEET_FORMAT = /^in-\d+, ?/iu;

/** A number before « p. » or « pages », unless it ends a list: « 473 + 494 p. », « 861/679 pages » count volumes. */
const PAGES = /(?<!\d\]? ?[+,/\-–] ?)(?<!\d)(?<pages>\d+) ?p(?:\.|ages\b)/gu;

/** « 1 vol. (557 p.) », « 1 volume/475 pages »: the number of pages, when there is only one. */
export function pagesIn(text: string): number | undefined {
  return onlyOne(
    [...text.replace(SHEET_FORMAT, '').matchAll(PAGES)].map((found) => Number(found[1])),
  );
}

/** « 21 cm », « 18 x 20 cm », as written. */
export function formatIn(text: string): string | undefined {
  const trimmed = text.trim();
  return /^\d+(?: ?[x×-] ?\d+)* ?cm$/u.test(trimmed) ? trimmed : undefined;
}

/**
 * An amount, its thousands apart by a space, then euros or French francs — no other francs. Three
 * digits after a point may be thousands or decimals: that amount is not read.
 */
const PRICES =
  /(?<![\d.,])(?<amount>\d{1,3}(?:[ \u00A0\u202F]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?) ?(?:(?<euro>EUR|€)|(?:F|fr)(?!\p{L})(?!\.? ?(?:suisse|belge|CFA|CH(?!\p{L})|s\.)))/giu;

/**
 * « 16,95 EUR », « 42 F », « 75 fr. ». A price in both currencies is one price, given in francs and
 * in euros while France changed: the euros are kept. Two prices in one currency say nothing sure.
 */
export function priceIn(text: string): Price | undefined {
  const amounts: Record<Currency, number[]> = { EUR: [], FRF: [] };
  for (const { groups } of text.matchAll(PRICES)) {
    const amount = Number((groups?.['amount'] ?? '').replaceAll(/\s/gu, '').replace(',', '.'));
    amounts[groups?.['euro'] === undefined ? 'FRF' : 'EUR'].push(amount);
  }
  const currency = amounts.EUR.length > 0 ? 'EUR' : 'FRF';
  const amount = onlyOne(amounts[currency]);
  if (amount === undefined) {
    return undefined;
  }
  const price = Price.of({ amount, currency });
  return price.ok ? price.value : undefined;
}

/** The value all agree on, if any. */
function onlyOne(values: readonly number[]): number | undefined {
  return new Set(values).size === 1 ? values[0] : undefined;
}
