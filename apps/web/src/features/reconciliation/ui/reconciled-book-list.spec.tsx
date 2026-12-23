import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ReconciledBook } from '../model/reconciled-book';
import type { ReconciliationAnswer } from '../model/reconciliation-state';
import { ReconciledBookList } from './reconciled-book-list';

const LA_PEST = { title: 'La Pest', author: 'Albert Camus' };
const READ = [LA_PEST, { title: 'La Chute' }, { title: 'Titre peu lisible' }];

const LA_PESTE = { recordId: 'ark:/12148/cb1', title: 'La peste', authors: ['Camus, Albert'] };

const CONFIRMED: ReconciledBook = {
  position: 0,
  read: LA_PEST,
  status: 'confirmed',
  reference: LA_PESTE,
  confirmedBy: 'automatic',
  titleOnly: false,
};

/** A reconciliation that never answers: the list stays as it is while the catalogue is asked. */
const neverAnswered = async () =>
  new Promise<ReconciliationAnswer>(() => {
    // Never settles.
  });

const answering = (answer: ReconciliationAnswer) => async () => answer;

function showAfterScan(reconcile: () => Promise<ReconciliationAnswer>) {
  render(
    <ReconciledBookList scanId="scan-1" books={READ} mode="after-scan" reconcile={reconcile} />,
  );
}

const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent);

describe('ReconciledBookList, while the catalogue is asked', () => {
  it('lists the books as read, with one wait announced for the whole list', () => {
    showAfterScan(neverAnswered);

    expect(rows()).toStrictEqual(['La Pest — Albert Camus', 'La Chute', 'Titre peu lisible']);
    expect(screen.getByRole('status').textContent).toBe(
      'Vérification auprès du catalogue de la BnF…',
    );
  });
});

// The list has no bullets, and WebKit then drops its list semantics unless the role is restated
// (.claude/rules/frontend/semantic-html.md): jsdom cannot show it, so the attribute is the contract.
describe('ReconciledBookList, for assistive technologies', () => {
  it('keeps its books a list, without bullets', () => {
    showAfterScan(neverAnswered);

    expect(screen.getByRole('list').getAttribute('role')).toBe('list');
  });
});

describe('ReconciledBookList, once the catalogue has answered', () => {
  it('sums up the statuses present, in place of the wait', async () => {
    showAfterScan(
      answering({
        status: 'answered',
        books: [
          CONFIRMED,
          { position: 1, read: { title: 'La Chute' }, status: 'ambiguous', candidates: [LA_PESTE] },
          { position: 2, read: { title: 'Titre peu lisible' }, status: 'not_found' },
        ],
      }),
    );

    await expect(
      screen.findByText('1 confirmé · 1 ambigu · 1 inconnu du catalogue'),
    ).resolves.not.toBeNull();
    expect(screen.getByRole('status').textContent).toBe(
      '1 confirmé · 1 ambigu · 1 inconnu du catalogue',
    );
  });
});

describe('ReconciledBookList, showing a confirmed book', () => {
  // FR-009: the reference form comes first, and what was read stays visible when it differs.
  it('shows a confirmed book by its reference, then what was read on the spine', async () => {
    showAfterScan(answering({ status: 'answered', books: [CONFIRMED] }));

    await screen.findByText('Confirmé');
    expect(rows()).toStrictEqual([
      'La peste — Camus, AlbertConfirméLu sur la tranche\u00A0: La Pest — Albert Camus',
    ]);
  });

  it('leaves out the reading when it is the reference title', async () => {
    const asRead = { ...CONFIRMED, read: { title: 'La peste' } };

    showAfterScan(answering({ status: 'answered', books: [asRead] }));

    await screen.findByText('Confirmé');
    expect(rows()).toStrictEqual(['La peste — Camus, AlbertConfirmé']);
  });

  it('shows the author read on the spine when the record names another', async () => {
    const penName: ReconciledBook = {
      ...CONFIRMED,
      read: { title: 'La Vie devant soi', author: 'Émile Ajar' },
      reference: {
        recordId: 'ark:/12148/cb2',
        title: 'La vie devant soi',
        authors: ['Gary, Romain'],
      },
    };

    showAfterScan(answering({ status: 'answered', books: [penName] }));

    await screen.findByText('Confirmé');
    expect(rows()).toStrictEqual([
      'La vie devant soi — Gary, RomainConfirméLu sur la tranche\u00A0: La Vie devant soi — Émile Ajar',
    ]);
  });
});

describe('ReconciledBookList, showing the form of the catalogue', () => {
  // The catalogue writes a name « Nom, Prénom »: a comma between two names would run them together.
  it('tells the authors of the record apart, whose names hold a comma', async () => {
    const authors = ['Venditti, Robert', 'Futaki, Attila', 'Riordan, Rick'];

    showAfterScan(
      answering({
        status: 'answered',
        books: [{ ...CONFIRMED, reference: { ...LA_PESTE, authors } }],
      }),
    );

    await expect(
      screen.findByText('Venditti, Robert ; Futaki, Attila ; Riordan, Rick', { exact: false }),
    ).resolves.not.toBeNull();
  });

  it('says a confirmation rests on the title alone when no author was read (FR-022)', async () => {
    showAfterScan(answering({ status: 'answered', books: [{ ...CONFIRMED, titleOnly: true }] }));

    await expect(screen.findByText('Confirmé sur le titre seul')).resolves.not.toBeNull();
  });

  it('cites the catalogue as the source of a reference form (FR-023)', async () => {
    showAfterScan(answering({ status: 'answered', books: [CONFIRMED] }));

    await expect(screen.findByText('Source : catalogue général de la BnF')).resolves.not.toBeNull();
  });
});
