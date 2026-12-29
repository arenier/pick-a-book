import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './app';
import { anAnswerToCome } from './testing/answer-to-come';
import {
  inTurn,
  navigateTo,
  recognised,
  resetBrowser,
  signInRequired,
  stubApi,
  type AnswerRequest,
} from './testing/browser';

/** Moving through the application while a photo is being sent: sent twice, it is paid for twice. */
const aPhoto = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'etagere.jpg', {
  type: 'image/jpeg',
});
const SENDING = 'Analyse de la photo en cours, cela peut prendre une trentaine de secondes…';

const sendButton = () => screen.getByRole('button', { name: 'Analyser la photo' });
const preview = () => screen.queryByRole('img', { name: 'Aperçu de l’étagère choisie' });

/** Sends a photo to an API that holds its answer back. `session`: what it says of the device. */
async function sendAPhoto(session: AnswerRequest = recognised) {
  const stored = anAnswerToCome<Response>();
  const api = stubApi({
    'GET /api/session': session,
    'GET /api/shelf-photos': () => Response.json({ items: [], nextCursor: null }),
    'POST /api/shelf-photos': async () => stored.promise,
    'POST /api/shelf-photos/an-id/scan': () => Response.json({ books: [] }),
  });
  render(<App />);
  await screen.findByRole('button', { name: 'Analyser la photo' });
  fireEvent.change(screen.getByLabelText('Photo de l’étagère'), { target: { files: [aPhoto] } });
  fireEvent.click(sendButton());
  const sent = () =>
    api.mock.calls.filter(([url, init]) => url === '/api/shelf-photos' && init?.method === 'POST');
  await waitFor(() => {
    expect(sent()).toHaveLength(1);
  });

  return { answer: stored.arrive, sent };
}

describe('App, leaving the upload screen while a photo is sent', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory());
  });
  afterEach(resetBrowser);

  it.each(['#/acces', '#/historique'])(
    'finds it still on its way on coming back from %s, and cannot send it again',
    async (elsewhere) => {
      const { sent } = await sendAPhoto();

      navigateTo(elsewhere);
      expect(screen.queryByRole('button', { name: 'Analyser la photo' })).toBeNull();
      navigateTo('#/');

      expect(screen.getByText(SENDING)).toBeDefined();
      expect(sendButton()).toHaveProperty('disabled', true);
      fireEvent.click(sendButton());
      expect(sent()).toHaveLength(1);
    },
  );

  it('starts afresh once it was analysed meanwhile: it is in the history', async () => {
    const { answer } = await sendAPhoto();
    navigateTo('#/historique');
    await screen.findByText('Vous n’avez encore envoyé aucune photo.');

    answer(Response.json({ id: 'an-id' }, { status: 201 }));
    await waitFor(() => {
      expect(screen.queryByText(SENDING)).toBeNull();
    });
    navigateTo('#/');

    expect(preview()).toBeNull();
    expect(sendButton()).toHaveProperty('disabled', true);
  });
});

// « Rien ne se perd sans le dire » (PRODUCT.md): it reached nobody, and nobody saw it fail.
describe('App, a photo that could not be sent while the user was elsewhere', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory());
  });
  afterEach(resetBrowser);

  it('is there to be sent again when they come back', async () => {
    const { answer } = await sendAPhoto();
    navigateTo('#/historique');

    answer(Response.json({}, { status: 500 }));
    await waitFor(() => {
      expect(screen.queryByText(SENDING)).toBeNull();
    });
    navigateTo('#/');

    expect(preview()).not.toBeNull();
    expect(sendButton()).toHaveProperty('disabled', false);
  });

  it('is kept while they sign in when the access was lost', async () => {
    const { answer } = await sendAPhoto(inTurn(recognised, signInRequired));
    navigateTo('#/historique');

    answer(signInRequired());

    await expect(
      screen.findByText(
        'Votre photo est gardée sur cet appareil. Vous la retrouverez après la connexion.',
      ),
    ).resolves.toBeDefined();
  });
});
