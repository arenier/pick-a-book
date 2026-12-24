import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { BookComplement } from '../model/book-complement';
import type { BookDetails } from '../model/book-details';
import type { ReconciledBook } from '../model/reconciled-book';
import { BARE_DETAILS, FULL_DETAILS } from '../testing/book-details';
import { ReconciledBookRow } from './reconciled-book-row';
import type { BookCardApi } from './use-book-card';

const BOOK: ReconciledBook = {
  position: 4,
  read: { title: 'La peste' },
  status: 'confirmed',
  reference: { recordId: 'ark:/12148/cb1', title: 'La peste', authors: [] },
  confirmedBy: 'automatic',
  titleOnly: false,
};
const NO_SUMMARY: BookDetails = { ...BARE_DETAILS, edition: { publisher: 'Gallimard' } };
const COMPLEMENT = { summary: 'Un résumé inventé.', link: 'https://books.example/volume' };
const SEARCHING = 'Recherche d’un résumé…';

/** Google Books, with nothing to add. */
const nothingFound: BookCardApi['complement'] = async () => {
  // No volume is this book.
};

/** The row of a book, over an API the spec gives. */
function showRow(cards: BookCardApi) {
  render(
    <ol>
      <ReconciledBookRow book={BOOK} scanId="scan-1" cards={cards} />
    </ol>,
  );
}

/** An API where the record says `details`, and Google Books `complement`. */
const saying = (details: BookDetails, complement: BookCardApi['complement']): BookCardApi => ({
  details: async () => ({ status: 'answered', details }),
  complement,
});

const press = () => {
  fireEvent.click(screen.getByRole('button', { name: /La peste/u }));
};

/** Google Books, answering when the spec chooses. */
function held() {
  const waiting: ((complement: BookComplement | undefined) => void)[] = [];
  const answered = new Promise<BookComplement | undefined>((resolve) => {
    waiting.push(resolve);
  });
  return {
    complement: async () => answered,
    answer: async () => {
      for (const resolve of waiting) {
        resolve(COMPLEMENT);
      }
      await answered;
    },
  };
}

describe('ReconciledBookRow, for a record without a summary', () => {
  it('shows the card at once, then what Google Books found, before the edition', async () => {
    const google = held();
    showRow(saying(NO_SUMMARY, google.complement));

    press();

    await expect(screen.findByText('Gallimard')).resolves.not.toBeNull();
    expect(screen.getByRole('status').textContent).toBe(SEARCHING);

    await act(google.answer);

    expect(screen.queryByText(SEARCHING)).toBeNull();
    expect(screen.getByRole('listitem').textContent).toMatch(
      /Un résumé inventé\..*Voir sur Google Books.*Édition de référence/u,
    );
  });

  it('drops the wait without a word when Google Books has nothing', async () => {
    showRow(saying(NO_SUMMARY, nothingFound));

    press();

    await screen.findByText('Gallimard');
    await vi.waitFor(() => {
      expect(screen.queryByText(SEARCHING)).toBeNull();
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Google/u)).toBeNull();
  });
});

describe('ReconciledBookRow, opening again a record without a summary', () => {
  // FR-011: what Google Books said is kept nowhere, not even for the next opening.
  it('asks Google Books again at each opening', async () => {
    const complement = vi.fn<BookCardApi['complement']>(async () => COMPLEMENT);
    showRow(saying(NO_SUMMARY, complement));
    press();
    await screen.findByText(COMPLEMENT.summary);

    press();
    press();

    expect(screen.getByRole('status').textContent).toBe(SEARCHING);
    await screen.findByText(COMPLEMENT.summary);
    expect(complement.mock.calls).toStrictEqual([
      ['scan-1', 4],
      ['scan-1', 4],
    ]);
  });

  it('stays closed when Google Books answers after the card was closed', async () => {
    const google = held();
    showRow(saying(NO_SUMMARY, google.complement));
    press();
    await screen.findByText(SEARCHING);

    press();
    await act(google.answer);

    expect(screen.queryByText(COMPLEMENT.summary)).toBeNull();
    expect(screen.queryByText('Gallimard')).toBeNull();
  });
});

// FR-010: a BnF summary always wins, and an incomplete record may still hold one.
describe('ReconciledBookRow, leaving Google Books alone', () => {
  it.each([
    ['the record has a summary', FULL_DETAILS],
    ['the record is incomplete', { ...NO_SUMMARY, isComplete: false }],
  ])('asks nothing when %s', async (_case, details) => {
    const complement = vi.fn<BookCardApi['complement']>(async () => COMPLEMENT);
    showRow(saying(details, complement));

    press();

    await screen.findByText('Édition de référence');
    expect(complement).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
