import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ReconciliationAnswer } from '../model/reconciliation-state';
import { ReconciledBookList } from './reconciled-book-list';

const LA_CHUTE = { title: 'La Chute' };
const ILLEGIBLE = { title: 'Titre peu lisible', author: 'Auteur peu lisible' };
const READ = [LA_CHUTE, ILLEGIBLE];

const answering = (answer: ReconciliationAnswer) => async () => answer;

function showAfterScan(answer: ReconciliationAnswer) {
  render(
    <ReconciledBookList
      scanId="scan-1"
      books={READ}
      mode="after-scan"
      reconcile={answering(answer)}
    />,
  );
}

const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent);

// Testing Library folds every blank, the no-break space before « : » included, into one space.
const UNAVAILABLE =
  'Le catalogue de la BnF n’a pas répondu : ces livres n’ont pas pu être vérifiés.';

describe('ReconciledBookList, for books without a reference', () => {
  it('shows an ambiguous book and a book unknown to the catalogue as they were read', async () => {
    showAfterScan({
      status: 'answered',
      books: [
        {
          position: 0,
          read: LA_CHUTE,
          status: 'ambiguous',
          candidates: [
            { recordId: 'ark:/12148/cb1', title: 'La chute', authors: ['Camus, Albert'] },
          ],
        },
        { position: 1, read: ILLEGIBLE, status: 'not_found' },
      ],
    });

    await screen.findByText('Ambigu');
    expect(rows()).toStrictEqual([
      'La ChuteAmbigu',
      'Titre peu lisible — Auteur peu lisibleInconnu du catalogue',
    ]);
    expect(screen.queryByText(UNAVAILABLE)).toBeNull();
    expect(screen.queryByText('Source : catalogue général de la BnF')).toBeNull();
  });

  // FR-008: a catalogue that did not answer is not « unknown to the catalogue ».
  it('says the catalogue did not answer, when a book could not be verified', async () => {
    showAfterScan({
      status: 'answered',
      books: [
        { position: 0, read: LA_CHUTE, status: 'not_verified' },
        { position: 1, read: ILLEGIBLE, status: 'not_found' },
      ],
    });

    await expect(screen.findByText(UNAVAILABLE)).resolves.not.toBeNull();
    expect(rows()).toStrictEqual([
      'La ChuteNon vérifié',
      'Titre peu lisible — Auteur peu lisibleInconnu du catalogue',
    ]);
  });
});

describe('ReconciledBookList, when the reconciliation could not be read', () => {
  it.each(['offline', 'unexpected'] as const)(
    'shows every book « non vérifié » when %s, and says the catalogue did not answer',
    async (failure) => {
      showAfterScan({ status: 'error', failure });

      await expect(screen.findByText('2 non vérifiés')).resolves.not.toBeNull();
      expect(rows()).toStrictEqual([
        'La ChuteNon vérifié',
        'Titre peu lisible — Auteur peu lisibleNon vérifié',
      ]);
      expect(screen.getByText(UNAVAILABLE)).not.toBeNull();
    },
  );

  // A screen reader hears the count and its reason together, not a count it cannot explain.
  it.each([
    ['unexpected', 'Le catalogue de la BnF n’a pas répondu'],
    ['rate_limited', 'Trop de demandes en peu de temps.'],
  ] as const)('announces why with the summary, when %s', async (failure, reason) => {
    showAfterScan({ status: 'error', failure });

    await screen.findByText('2 non vérifiés');
    expect(screen.getByRole('status').textContent).toContain('2 non vérifiés');
    expect(screen.getByRole('status').textContent).toContain(reason);
  });

  it('asks to wait a minute when the limit by source is reached', async () => {
    showAfterScan({ status: 'error', failure: 'rate_limited' });

    await expect(
      screen.findByText('Trop de demandes en peu de temps. Patientez une minute puis réessayez.'),
    ).resolves.not.toBeNull();
    expect(screen.queryByText(UNAVAILABLE)).toBeNull();
  });
});
