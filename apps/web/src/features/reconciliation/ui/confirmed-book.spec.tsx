import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { BookDetailsAnswer } from '../model/book-card-state';
import type { ReconciledBook } from '../model/reconciled-book';
import { BARE_DETAILS, FULL_DETAILS } from '../testing/book-details';
import { ReconciledBookRow } from './reconciled-book-row';
import type { BookCardApi } from './use-book-card';

type LoadDetails = (scanId: string, position: number) => Promise<BookDetailsAnswer>;

const confirmed = (position: number, title: string): ReconciledBook => ({
  position,
  read: { title: `${title} lu` },
  status: 'confirmed',
  reference: { recordId: `ark:/12148/cb${position}`, title, authors: ['Camus, Albert'] },
  confirmedBy: 'automatic',
  titleOnly: false,
});

const FULL: BookDetailsAnswer = { status: 'answered', details: FULL_DETAILS };
const LIGHT: BookDetailsAnswer = {
  status: 'answered',
  details: { ...BARE_DETAILS, isComplete: false, edition: { publisher: 'Gallimard' } },
};
const OFFLINE: BookDetailsAnswer = { status: 'error', failure: 'offline' };

/** An API that answers each call in turn, then its last answer again. */
function answering(...answers: readonly [BookDetailsAnswer, ...BookDetailsAnswer[]]) {
  const load = vi.fn<LoadDetails>(async () => answers[0]);
  for (const answer of answers) {
    load.mockResolvedValueOnce(answer);
  }
  return load;
}

/** An API whose cards need no complement: Google Books has its own spec. */
const over = (details: LoadDetails): BookCardApi => ({
  details,
  complement: async () => {
    // Never asked of a record with a summary, or of an incomplete one.
  },
});

function showRows(loadDetails: LoadDetails, ...books: readonly ReconciledBook[]) {
  renderRows(over(loadDetails), books);
}

function renderRows(cards: BookCardApi, books: readonly ReconciledBook[]) {
  render(
    <ol>
      {books.map((book) => (
        <ReconciledBookRow key={book.position} book={book} scanId="scan-1" cards={cards} />
      ))}
    </ol>,
  );
}

const row = (title = 'La peste') => screen.getByRole('button', { name: new RegExp(title, 'u') });
const SUMMARY = 'Un résumé inventé.';

describe('ReconciledBookRow, for a confirmed book', () => {
  it('opens its card under the row, and closes it by the same row', async () => {
    const load = answering(FULL);
    showRows(load, confirmed(4, 'La peste'));
    expect(row().getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(row());

    const summary = await screen.findByText(SUMMARY);
    expect(row().getAttribute('aria-expanded')).toBe('true');
    const card = document.getElementById(String(row().getAttribute('aria-controls')));
    expect(card?.contains(summary)).toBe(true);
    expect(load.mock.calls).toStrictEqual([['scan-1', 4]]);

    fireEvent.click(row());

    expect(screen.queryByText(SUMMARY)).toBeNull();
    expect(row().getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps what was read on the spine out of the button', () => {
    showRows(answering(FULL), confirmed(0, 'La peste'));

    expect(row().textContent).toBe('La peste — Camus, AlbertConfirmé');
    expect(screen.getByText('Lu sur la tranche : La peste lu')).not.toBeNull();
  });

  it('has a target a thumb can hit', () => {
    showRows(answering(FULL), confirmed(0, 'La peste'));

    expect(row().className).toContain('min-h-11');
  });
});

describe('ReconciledBookRow, among the other rows', () => {
  // Closing one for the other would make the list jump under the thumb (design-brief.md §6).
  it('keeps two cards open at once', async () => {
    showRows(answering(FULL), confirmed(0, 'La peste'), confirmed(1, 'La chute'));

    fireEvent.click(row('La peste'));
    fireEvent.click(row('La chute'));

    await expect(screen.findAllByText(SUMMARY)).resolves.toHaveLength(2);
  });

  it('closes from the foot of the card, and gives the focus back to the row', async () => {
    showRows(answering(FULL), confirmed(0, 'La peste'));
    fireEvent.click(row());

    fireEvent.click(await screen.findByRole('button', { name: 'Refermer' }));

    expect(screen.queryByText(SUMMARY)).toBeNull();
    expect(document.activeElement).toBe(row());
  });
});

// FR-001: a card for the confirmed books only.
describe('ReconciledBookRow, for a book that is not confirmed', () => {
  it.each(['not_found', 'not_verified', 'pending', 'checking'] as const)(
    'has nothing to open: %s',
    (status) => {
      showRows(answering(FULL), { position: 0, read: { title: 'La Pest' }, status });

      expect(screen.queryByRole('button')).toBeNull();
    },
  );
});

describe('ReconciledBookRow, opening a card again', () => {
  it('shows a complete record at once, without asking it again', async () => {
    const load = answering(FULL);
    showRows(load, confirmed(0, 'La peste'));
    fireEvent.click(row());
    await screen.findByText(SUMMARY);

    fireEvent.click(row());
    fireEvent.click(row());

    expect(screen.getByText(SUMMARY)).not.toBeNull();
    expect(load).toHaveBeenCalledOnce();
  });

  it('asks an incomplete one again, with what is known on screen', async () => {
    const load = answering(LIGHT, FULL);
    showRows(load, confirmed(0, 'La peste'));
    fireEvent.click(row());
    await screen.findByText('Gallimard');

    fireEvent.click(row());
    fireEvent.click(row());

    expect(screen.getByRole('link', { name: /Voir la notice/u })).not.toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Consultation de la notice…');
    await expect(screen.findByText(SUMMARY)).resolves.not.toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('falls back on what is known when it cannot be asked again', async () => {
    showRows(answering(LIGHT, OFFLINE), confirmed(0, 'La peste'));
    fireEvent.click(row());
    await screen.findByText('Gallimard');

    fireEvent.click(row());
    fireEvent.click(row());

    await expect(screen.findByText('Gallimard')).resolves.not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

/** An API whose answer comes when the spec chooses. */
function held() {
  const waiting: ((answer: BookDetailsAnswer) => void)[] = [];
  const answered = new Promise<BookDetailsAnswer>((resolve) => {
    waiting.push(resolve);
  });
  return {
    load: async () => answered,
    answer: async () => {
      for (const resolve of waiting) {
        resolve(FULL);
      }
      await answered;
    },
  };
}

describe('ReconciledBookRow, while its card is asked', () => {
  it('announces the wait', () => {
    showRows(held().load, confirmed(0, 'La peste'));

    fireEvent.click(row());

    expect(screen.getByRole('status').textContent).toBe('Consultation de la notice…');
    // The row itself is still in reach: a second way to close is for the foot of a long card.
    expect(screen.queryByRole('button', { name: 'Refermer' })).toBeNull();
  });

  it('stays closed when the answer comes after it was closed', async () => {
    const late = held();
    showRows(late.load, confirmed(0, 'La peste'));
    fireEvent.click(row());
    fireEvent.click(row());

    await act(late.answer);

    expect(row().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText(SUMMARY)).toBeNull();
  });
});

describe('ReconciledBookRow, when its card cannot be read', () => {
  it.each([
    [
      'offline',
      'La fiche n’a pas pu s’ouvrir\u00A0: le service ne répond pas. Vérifiez votre connexion, puis réessayez.',
    ],
    ['rate_limited', 'Trop de demandes en peu de temps. Patientez une minute puis réessayez.'],
    ['unexpected', 'La fiche n’a pas pu s’ouvrir. Réessayez dans un moment.'],
  ] as const)('says why: %s', async (failure, sentence) => {
    showRows(answering({ status: 'error', failure }), confirmed(0, 'La peste'));

    fireEvent.click(row());

    expect((await screen.findByRole('alert')).textContent).toContain(sentence);
  });

  it('tries again, the focus kept on the row', async () => {
    showRows(answering(OFFLINE, FULL), confirmed(0, 'La peste'));
    fireEvent.click(row());

    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(document.activeElement).toBe(row());
    await expect(screen.findByText(SUMMARY)).resolves.not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
