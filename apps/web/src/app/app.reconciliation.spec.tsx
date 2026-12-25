import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from './app';

/**
 * The reconciliation through the shell (specs/003-bibliographic-reconciliation, US1): the books of
 * a photo show with their status right after the analysis, and again on opening the upload. The
 * API is a `fetch` double that answers by what it is asked.
 */
const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

const LA_PESTE_READ = { title: 'La Peste', author: 'Albert Camus' };
const LA_PESTE = { recordId: 'ark:/12148/cb1', title: 'La peste', authors: ['Camus, Albert'] };
const CONFIRMED = {
  position: 0,
  read: LA_PESTE_READ,
  status: 'confirmed',
  reference: LA_PESTE,
  confirmedBy: 'automatic',
  titleOnly: false,
};

type Api = (url: string, init?: RequestInit) => Response;

function stubApi(answer: Api) {
  const fetchDouble = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async (url, init) => answer(url, init),
  );
  vi.stubGlobal('fetch', fetchDouble);

  return fetchDouble;
}

const reconciliationRequests = (fetchDouble: ReturnType<typeof stubApi>) =>
  fetchDouble.mock.calls
    .filter(([url]) => url.endsWith('/reconciliation'))
    .map(([, init]) => init?.method);

function resetBrowser(): void {
  window.location.hash = '';
  vi.unstubAllGlobals();
}

/** A photo the API keeps, analyses into one book, and reconciles against the catalogue. */
const analysedPhotoApi: Api = (url, init) => {
  if (url.endsWith('/reconciliation')) {
    return Response.json({ books: [CONFIRMED] });
  }
  if (url.endsWith('/scan')) {
    return Response.json({ books: [{ ...LA_PESTE_READ, confidence: 0.9 }] });
  }
  return init?.method === 'POST'
    ? Response.json({ id: anId }, { status: 201 })
    : Response.json({ statusCode: 404 }, { status: 404 });
};

describe('App, the books of a photo just analysed', () => {
  afterEach(resetBrowser);

  it('shows each book with its status, after one request to reconcile them', async () => {
    const fetchDouble = stubApi(analysedPhotoApi);
    render(<App />);

    fireEvent.change(screen.getByLabelText('Photo de l’étagère'), {
      target: {
        files: [new File([new Uint8Array([0xff, 0xd8, 0xff])], 'a.jpg', { type: 'image/jpeg' })],
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyser la photo' }));

    await expect(screen.findByText('1 confirmé')).resolves.not.toBeNull();
    // The spine reads as the record's title but for its case: the reading is not repeated.
    expect(screen.getByRole('listitem').textContent).toBe('La peste — Camus, AlbertConfirmé');
    expect(reconciliationRequests(fetchDouble)).toStrictEqual(['POST']);
  });
});

/** A completed upload whose books the API reads as `kept`, and reconciles to `CONFIRMED`. */
const completedUploadApi =
  (kept: unknown): Api =>
  (url, init) => {
    if (url.endsWith('/reconciliation')) {
      return Response.json({ books: [init?.method === 'POST' ? CONFIRMED : kept] });
    }
    return Response.json({
      id: anId,
      createdAt: '2026-09-27T14:03:12.481Z',
      outcome: 'completed',
      hasThumbnail: false,
      analysing: false,
      books: [{ ...LA_PESTE_READ, confidence: 0.9 }],
    });
  };

// FR-024: the detail shows what is kept, and reconciles only what never was.
describe('App, the books of an upload opened from the history', () => {
  afterEach(resetBrowser);

  it('shows the kept statuses, without asking the catalogue again', async () => {
    const fetchDouble = stubApi(completedUploadApi(CONFIRMED));
    window.location.hash = `#/historique/${anId}`;

    render(<App />);

    await expect(screen.findByText('1 confirmé')).resolves.not.toBeNull();
    expect(reconciliationRequests(fetchDouble)).toStrictEqual(['GET']);
  });

  it('reconciles the books of an upload never reconciled', async () => {
    const neverReconciled = { position: 0, read: LA_PESTE_READ, status: 'pending' };
    const fetchDouble = stubApi(completedUploadApi(neverReconciled));
    window.location.hash = `#/historique/${anId}`;

    render(<App />);

    await expect(screen.findByText('1 confirmé')).resolves.not.toBeNull();
    expect(reconciliationRequests(fetchDouble)).toStrictEqual(['GET', 'POST']);
  });
});
