import { describe, expect, it } from 'vitest';

import { formatIn, pagesIn, priceIn, yearIn } from './edition-values.js';

// Values read in real records (specs/004-bibliographic-enrichment, research.md §4).
describe('yearIn', () => {
  it.each([
    ['DL 2010', 2010],
    ['impr. 2007', 2007],
    ['cop. 1975', 1975],
    ['impr. 2012-', 2012],
    ['01/10/2026', 2026],
    ['DL 1998, cop. 1996', 1998],
    ['5757 [1997]', 1997],
    ['[198-?]', undefined],
    ['20101', undefined],
  ])('reads "%s"', (text, year) => {
    expect(yearIn(text)).toBe(year);
  });
});

describe('pagesIn', () => {
  it.each([
    ['1 vol. (557 p.)', 557],
    ['XIII-386 p.', 386],
    ['128 p.', 128],
    ['In-8° (21 cm), 379 p. [D. L. 1462-62]', 379],
    ['283 p.-[8] p. de pl.', 283],
    ['1 volume/475 pages', 475],
    // The 16 is the format of the sheet, not the first count of a list.
    ['In-16, 159 p.', 159],
    ['120 p., 340 p.', undefined],
    ['2 vol.', undefined],
    // One count by volume: none is the book's.
    ['4 vol., 473 + 494 + 459 + 485 p.', undefined],
    ['3 vol., 352 + 350 + 323 p.', undefined],
    ['2 vol. (317, 397 p.)', undefined],
    ['317, 397 pages', undefined],
    ['2 volumes/861/679 pages', undefined],
    ['3 volumes/288/288 pages', undefined],
    ['5 parties en 1 vol. (154-136-122-176-145 p.)', undefined],
  ])('reads "%s"', (text, pages) => {
    expect(pagesIn(text)).toBe(pages);
  });
});

describe('formatIn', () => {
  it.each([
    ['21 cm', '21 cm'],
    ['18 x 20 cm', '18 x 20 cm'],
    [' 27 cm ', '27 cm'],
    ['in-8°', undefined],
  ])('reads "%s"', (text, format) => {
    expect(formatIn(text)).toBe(format);
  });
});

const printed = (text: string) => {
  const price = priceIn(text);
  return price === undefined ? undefined : `${price.amount} ${price.currency}`;
};

describe('priceIn', () => {
  it.each([
    ['16,95 EUR', '16.95 EUR'],
    ['18 EUR', '18 EUR'],
    ['42 F', '42 FRF'],
    ['19,20 F.', '19.2 FRF'],
    ['75 fr.', '75 FRF'],
    ['1 200 F', '1200 FRF'],
  ])('reads "%s"', (text, price) => {
    expect(printed(text)).toBe(price);
  });

  // One price printed in both currencies while France changed from one to the other.
  it('reads the euros of a price given in francs and euros', () => {
    expect(printed('Prix : 95 F : 14,50 EUR')).toBe('14.5 EUR');
  });

  it.each([
    ['two prices in one currency', '12 EUR (br.), 20 EUR (rel.)'],
    ['a currency it does not know', '250 FB'],
    ['francs of another country', '30 F suisses'],
    ['Swiss francs, by their code', '30 F CH'],
    ['Swiss francs, abbreviated', '12 fr. s.'],
    ['a point that may set thousands apart', '1.200 F'],
    ['no price', 'gratuit'],
  ])('leaves out %s', (_case, text) => {
    expect(printed(text)).toBeUndefined();
  });
});
