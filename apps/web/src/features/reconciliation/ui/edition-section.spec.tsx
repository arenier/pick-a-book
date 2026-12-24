import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { EditionDetails } from '../model/book-details';
import { EditionSection } from './edition-section';

/** The pairs of the section, « label = value ». */
const pairsOf = (edition: EditionDetails) => {
  const { container } = render(<EditionSection edition={edition} />);
  return [...container.querySelectorAll('dl > div')].map((pair) =>
    [...pair.children].map((part) => part.textContent).join(' = '),
  );
};

const EMPTY: EditionDetails = {};
const ISBN_ALONE: EditionDetails = { isbn: '2070360024' };

describe('EditionSection', () => {
  it('does not show when the record says nothing of its edition', () => {
    const { container } = render(<EditionSection edition={EMPTY} />);

    expect(container.textContent).toBe('');
  });

  it('has a heading a screen reader can jump to', () => {
    render(<EditionSection edition={ISBN_ALONE} />);

    expect(screen.getByRole('heading', { level: 2, name: 'Édition de référence' })).not.toBeNull();
  });

  // FR-004: nobody reads a price before knowing whose it is.
  it('warns before any value', () => {
    const { container } = render(<EditionSection edition={ISBN_ALONE} />);

    expect(container.textContent).toMatch(
      /^Édition de référence.*peuvent différer\..*2070360024$/u,
    );
  });

  it.each([
    ['a publisher with no year', { publisher: 'Nathan' }, 'Éditeur = Nathan'],
    ['a year with no publisher', { year: 1972 }, 'Année = 1972'],
    ['pages with no size', { pages: 115 }, 'Format = 115 pages'],
    ['a single page', { pages: 1 }, 'Format = 1 page'],
    ['a size with no pages', { format: '21 cm' }, 'Format = 21 cm'],
    ['a collection with no number', { collection: { name: 'Folio' } }, 'Collection = Folio'],
  ])('shows %s', (_case, edition, pair) => {
    expect(pairsOf(edition)).toStrictEqual([pair]);
  });

  // FR-005: a price in francs stays in francs.
  it.each([
    [{ amount: 42, currency: 'FRF' }, '42\u00A0F'],
    [{ amount: 19.2, currency: 'FRF' }, '19,20\u00A0F'],
    [{ amount: 18, currency: 'EUR' }, '18\u00A0€'],
    [{ amount: 6.5, currency: 'EUR' }, '6,50\u00A0€'],
  ] as const)('shows the price as it was printed: %o', (price, printed) => {
    expect(pairsOf({ price })).toStrictEqual([`Prix neuf à la parution = ${printed}`]);
  });
});
