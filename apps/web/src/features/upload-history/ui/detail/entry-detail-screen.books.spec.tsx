import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { DetectedBook } from '../../model/detected-book';
import type { HistoryOutcome } from '../../model/history-entry';
import type { DetailAnswer } from '../../model/history-state';
import { EntryDetailScreen } from './entry-detail-screen';
import type { RenderBooks } from './loaded-entry';
import type { LoadDetail, RescanShelfScan } from './use-entry-detail';

/**
 * The books of an upload shown by the caller, in place of the plain list: the shell puts their
 * reconciliation there (specs/003-bibliographic-reconciliation).
 */
const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

const LA_PESTE: DetectedBook[] = [{ author: 'Albert Camus', title: 'La Peste', confidence: 0.9 }];

const found = (outcome: HistoryOutcome, books?: readonly DetectedBook[]): DetailAnswer => ({
  status: 'found',
  entry: { id: anId, sentAt: new Date('2026-09-27T14:03:12.481Z'), outcome, hasThumbnail: false },
  books,
});

const loadOf = (answer: DetailAnswer) => vi.fn<LoadDetail>(async () => answer);

const theCallersBooks = () => vi.fn<RenderBooks>((entry) => <p>{`livres de ${entry.id}`}</p>);

describe('EntryDetailScreen, with books shown by its caller', () => {
  it('hands the caller the id of the upload and its books, in place of its own list', async () => {
    const renderBooks = theCallersBooks();

    render(
      <EntryDetailScreen
        id={anId}
        load={loadOf(found({ kind: 'books', count: 1 }, LA_PESTE))}
        renderBooks={renderBooks}
      />,
    );

    await expect(screen.findByText(`livres de ${anId}`)).resolves.not.toBeNull();
    expect(renderBooks).toHaveBeenLastCalledWith({ id: anId, books: LA_PESTE });
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('hands over the books an analysis run again has just found', async () => {
    const renderBooks = theCallersBooks();
    const rescan = vi.fn<RescanShelfScan>(async () => ({ status: 'completed', books: LA_PESTE }));
    render(
      <EntryDetailScreen
        id={anId}
        load={loadOf(found({ kind: 'failed' }))}
        rescan={rescan}
        renderBooks={renderBooks}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Relancer l’analyse' }));

    await expect(screen.findByText(`livres de ${anId}`)).resolves.not.toBeNull();
    expect(renderBooks).toHaveBeenLastCalledWith({ id: anId, books: LA_PESTE });
  });
});

// specs/002-upload-history, US2: an upload with no books keeps its own message.
describe('EntryDetailScreen, with no books for its caller to show', () => {
  it.each([
    ['no book detected', found({ kind: 'none' }, []), 'Aucun livre détecté sur cette photo.'],
    ['a failed analysis', found({ kind: 'failed' }), 'L’analyse de cette photo a échoué.'],
    [
      'an analysis not started',
      found({ kind: 'notStarted' }),
      'L’analyse de cette photo n’a pas été lancée.',
    ],
  ])('keeps its message for %s, without calling the caller', async (_label, answer, message) => {
    const renderBooks = theCallersBooks();

    render(<EntryDetailScreen id={anId} load={loadOf(answer)} renderBooks={renderBooks} />);

    await expect(screen.findByText(message)).resolves.not.toBeNull();
    expect(renderBooks).not.toHaveBeenCalled();
  });
});
