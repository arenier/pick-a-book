import { act, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { ReconciliationAnswer } from '../model/reconciliation-state';
import { ReconciledBookList } from './reconciled-book-list';

type AskReconciliation = (scanId: string) => Promise<ReconciliationAnswer>;

const READ = [{ title: 'La Chute' }];

const settled: ReconciliationAnswer = {
  status: 'answered',
  books: [{ position: 0, read: { title: 'La Chute' }, status: 'not_found' }],
};

const pending: ReconciliationAnswer = {
  status: 'answered',
  books: [{ position: 0, read: { title: 'La Chute' }, status: 'pending' }],
};

// One call per scan and per mode, even when React runs its effects twice in development.
describe('ReconciledBookList, right after an analysis', () => {
  it('asks once to reconcile the books of the scan, and reads nothing', async () => {
    const reconcile = vi.fn<AskReconciliation>(async () => settled);
    const read = vi.fn<AskReconciliation>(async () => settled);

    render(
      <StrictMode>
        <ReconciledBookList
          scanId="scan-1"
          books={READ}
          mode="after-scan"
          reconcile={reconcile}
          read={read}
        />
      </StrictMode>,
    );

    await screen.findByText('Inconnu du catalogue');
    expect(reconcile.mock.calls).toStrictEqual([['scan-1']]);
    expect(read).not.toHaveBeenCalled();
  });
});

// FR-024: the detail of an upload shows what is kept, and reconciles what never was.
describe('ReconciledBookList, on opening the detail of an upload', () => {
  it('reads the kept state once, and asks the catalogue nothing when every book is settled', async () => {
    const reconcile = vi.fn<AskReconciliation>(async () => settled);
    const read = vi.fn<AskReconciliation>(async () => settled);

    render(
      <StrictMode>
        <ReconciledBookList
          scanId="scan-1"
          books={READ}
          mode="on-open"
          reconcile={reconcile}
          read={read}
        />
      </StrictMode>,
    );

    await screen.findByText('Inconnu du catalogue');
    expect(read.mock.calls).toStrictEqual([['scan-1']]);
    expect(reconcile).not.toHaveBeenCalled();
  });

  it('reconciles once the books never searched', async () => {
    const reconcile = vi.fn<AskReconciliation>(async () => settled);
    const read = vi.fn<AskReconciliation>(async () => pending);

    render(
      <StrictMode>
        <ReconciledBookList
          scanId="scan-1"
          books={READ}
          mode="on-open"
          reconcile={reconcile}
          read={read}
        />
      </StrictMode>,
    );

    await screen.findByText('Inconnu du catalogue');
    expect(read.mock.calls).toStrictEqual([['scan-1']]);
    expect(reconcile.mock.calls).toStrictEqual([['scan-1']]);
  });
});

describe('ReconciledBookList, on opening an upload whose state cannot be read', () => {
  it('shows the books « non vérifiés » when the kept state cannot be read, and reconciles nothing', async () => {
    const reconcile = vi.fn<AskReconciliation>(async () => settled);
    const read = vi.fn<AskReconciliation>(async () => ({ status: 'error', failure: 'offline' }));

    render(
      <ReconciledBookList
        scanId="scan-1"
        books={READ}
        mode="on-open"
        reconcile={reconcile}
        read={read}
      />,
    );

    await expect(screen.findByText('Non vérifié')).resolves.not.toBeNull();
    expect(reconcile).not.toHaveBeenCalled();
  });
});

const halfway: ReconciliationAnswer = {
  status: 'answered',
  books: [
    {
      position: 0,
      read: { title: 'La Peste' },
      status: 'confirmed',
      reference: { recordId: 'ark:/12148/cb1', title: 'La peste', authors: [] },
      confirmedBy: 'automatic',
      titleOnly: false,
    },
    { position: 1, read: { title: 'La Chute' }, status: 'pending' },
    { position: 2, read: { title: 'Illisible' }, status: 'not_found' },
  ],
};

const readHalfway: AskReconciliation = async () => halfway;
const READ_HALFWAY = [{ title: 'La Peste' }, { title: 'La Chute' }, { title: 'Illisible' }];

// The API keeps the books one by one: an upload left halfway mixes the verdicts it has with books
// still to search, and a failure of the call that searches the rest takes no verdict back.
describe('ReconciledBookList, on opening an upload reconciled halfway', () => {
  it.each(['offline', 'rate_limited', 'unexpected'] as const)(
    'keeps the verdicts it read, and shows only the rest « non vérifié », when the rest fails: %s',
    async (failure) => {
      const reconcile = vi.fn<AskReconciliation>(async () => ({ status: 'error', failure }));

      render(
        <ReconciledBookList
          scanId="scan-1"
          books={READ_HALFWAY}
          mode="on-open"
          reconcile={reconcile}
          read={readHalfway}
        />,
      );

      await expect(
        screen.findByText('1 confirmé · 1 inconnu du catalogue · 1 non vérifié'),
      ).resolves.not.toBeNull();
      expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toStrictEqual([
        'La pesteConfirmé',
        'La ChuteNon vérifié',
        'IllisibleInconnu du catalogue',
      ]);
    },
  );
});

const reconcileSettled = async () => settled;

/** A reconciliation the spec answers when it chooses, to order its answer after another one. */
function aHeldReconciliation() {
  const resolvers: ((answer: ReconciliationAnswer) => void)[] = [];
  const answered = new Promise<ReconciliationAnswer>((resolve) => {
    resolvers.push(resolve);
  });

  return {
    answered,
    reconcile: async () => answered,
    answer: (answer: ReconciliationAnswer) => {
      for (const resolve of resolvers) {
        resolve(answer);
      }
    },
  };
}

describe('ReconciledBookList, when the screen moves to another scan', () => {
  it('drops the answer of the scan it has left, even when it comes last', async () => {
    const leftScan = aHeldReconciliation();
    const { rerender } = render(
      <ReconciledBookList
        scanId="scan-1"
        books={READ}
        mode="after-scan"
        reconcile={leftScan.reconcile}
      />,
    );

    rerender(
      <ReconciledBookList
        scanId="scan-2"
        books={READ}
        mode="after-scan"
        reconcile={reconcileSettled}
      />,
    );
    await screen.findByText('Inconnu du catalogue');
    await act(async () => {
      leftScan.answer({ status: 'error', failure: 'offline' });
      await leftScan.answered;
    });

    expect(screen.getByText('Inconnu du catalogue')).not.toBeNull();
    expect(screen.queryByText('Non vérifié')).toBeNull();
  });
});
