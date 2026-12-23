import { Price, type Currency } from '@pick-a-book/bibliography-domain';

// What cataloguers wrote by hand, read back: specs/004-bibliographic-enrichment, research.md §4.
// Each function answers `undefined` to what it does not recognise, never a guess.

/** « DL 2010 », « impr. 2007 », « 01/10/2026 »: the first number of four digits. */
export function yearIn(text: string): number | undefined {
  const digits = /(?<!\d)\d{4}(?!\d)/u.exec(text)?.[0];
  return digits === undefined ? undefined : Number(digits);
}

/** « 1 vol. (557 p.) », « XIII-386 p. »: the number before « p. », when there is only one. */
export function pagesIn(text: string): number | undefined {
  return onlyOne([...text.matchAll(/(?<pages>\d+) ?p\./gu)].map((found) => Number(found[1])));
}

/** « 21 cm », « 18 x 20 cm », as written. */
export function formatIn(text: string): string | undefined {
  const trimmed = text.trim();
  return /^\d+(?: ?[x×-] ?\d+)* ?cm$/u.test(trimmed) ? trimmed : undefined;
}

/** An amount, its thousands apart by a space, then euros or French francs — no other francs. */
const PRICES =
  /(?<amount>\d{1,3}(?:[ \u00A0\u202F]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?) ?(?:(?<euro>EUR|€)|(?:F|fr)(?!\p{L})(?!\.? ?(?:suisse|belge|CFA)))/giu;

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
