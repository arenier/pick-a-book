import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from './app';

/**
 * The card of a confirmed book through the shell (specs/004-bibliographic-enrichment, US1 and
 * US4): it opens the same from the result of an analysis and from an upload of the history.
 */
const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';
const READ = { title: 'La Peste', author: 'Albert Camus' };

const RECONCILED = {
  books: [
    {
      position: 0,
      read: READ,
      status: 'confirmed',
      reference: { recordId: 'ark:/12148/cb1', title: 'La peste', authors: ['Camus, Albert'] },
      confirmedBy: 'automatic',
      titleOnly: false,
    },
  ],
};

/** What the API answers to each request; a 404 to any other. */
const ANSWERS: Record<string, unknown> = {
  [`POST /shelf-photos/${anId}/scan`]: { books: [{ ...READ, confidence: 0.9 }] },
  [`GET /shelf-photos/${anId}`]: {
    id: anId,
    createdAt: '2026-09-27T14:03:12.481Z',
    outcome: 'completed',
    hasThumbnail: false,
    analysing: false,
    books: [{ ...READ, confidence: 0.9 }],
  },
  [`GET /shelf-photos/${anId}/reconciliation`]: RECONCILED,
  [`POST /shelf-photos/${anId}/reconciliation`]: RECONCILED,
  [`GET /shelf-photos/${anId}/books/0/details`]: {
    isComplete: true,
    recordUrl: 'https://catalogue.bnf.fr/ark:/12148/cb1',
    genre: '803',
    edition: { publisher: 'Gallimard' },
  },
};

function stubApi() {
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const request = `${init?.method ?? 'GET'} ${url.replace(/^\/api/u, '')}`;
    if (request === 'POST /shelf-photos') {
      return Response.json({ id: anId }, { status: 201 });
    }
    return request in ANSWERS
      ? Response.json(ANSWERS[request])
      : Response.json({ statusCode: 404 }, { status: 404 });
  });
}

/** Opens the only book of the screen, and reads its row with its card. */
async function openedCard() {
  fireEvent.click(await screen.findByRole('button', { name: /La peste/u }));
  await screen.findByText('Romans et fiction romanesque');
  return screen.getByRole('listitem').textContent;
}

const CARD = /Confirmé.*Romans et fiction romanesque.*Édition de référence.*Gallimard.*Refermer$/u;

describe('App, the card of a confirmed book', () => {
  afterEach(() => {
    window.location.hash = '';
    vi.unstubAllGlobals();
  });

  it('opens from the result of an analysis', async () => {
    stubApi();
    render(<App />);
    fireEvent.change(screen.getByLabelText('Photo de l’étagère'), {
      target: {
        files: [new File([new Uint8Array([0xff, 0xd8, 0xff])], 'a.jpg', { type: 'image/jpeg' })],
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyser la photo' }));

    await expect(openedCard()).resolves.toMatch(CARD);
  });

  it('opens from an upload of the history', async () => {
    stubApi();
    window.location.hash = `#/historique/${anId}`;
    render(<App />);

    await expect(openedCard()).resolves.toMatch(CARD);
  });
});
