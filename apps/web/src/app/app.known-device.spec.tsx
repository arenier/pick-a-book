import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { signedInHere } from '../features/access/model/device-marks';
import App from './app';
import { anAnswerToCome } from './testing/answer-to-come';
import {
  cutConnection,
  inTurn,
  openPageAt,
  recognised,
  resetBrowser,
  signInRequired,
  stubApi,
} from './testing/browser';

const uploadButton = () => screen.queryByRole('button', { name: 'Analyser la photo' });
const emptyHistory = () => Response.json({ items: [], nextCursor: null });

// FR-021: signed in here before, the user is not made to wait for a check they do not see.
describe('App, on a device where someone signed in before', () => {
  beforeEach(() => {
    signedInHere.set();
  });
  afterEach(resetBrowser);

  it('lets a photo be chosen before the access is confirmed', async () => {
    const session = anAnswerToCome<Response>();
    stubApi({ 'GET /api/session': async () => session.promise });

    render(<App />);

    expect(uploadButton()).not.toBeNull();
    expect(screen.queryByText('Ouverture de l’application…')).toBeNull();
  });

  // SC-006: the history is asked along with the check, and only its answer waits.
  it('shows nothing of the history before that, even once it has answered', async () => {
    const session = anAnswerToCome<Response>();
    const api = stubApi({
      'GET /api/session': async () => session.promise,
      'GET /api/shelf-photos': emptyHistory,
    });
    openPageAt('#/historique');

    render(<App />);
    await waitFor(() => {
      expect(api).toHaveBeenCalledTimes(2);
    });

    expect(screen.getByRole('status').textContent).toBe('Chargement de l’historique…');
    session.arrive(recognised());
    await expect(
      screen.findByText('Vous n’avez encore envoyé aucune photo.'),
    ).resolves.toBeDefined();
  });
});

describe('App, on a known device that is refused, or has no network', () => {
  beforeEach(() => {
    signedInHere.set();
  });
  afterEach(resetBrowser);

  it('takes the content away at the first refusal', async () => {
    stubApi({ 'GET /api/session': signInRequired });

    render(<App />);

    await screen.findByRole('heading', { name: 'Connexion' });
    expect(uploadButton()).toBeNull();
  });

  it('keeps the upload screen without a network: the failure is told on sending', async () => {
    const api = stubApi({ 'GET /api/session': cutConnection });
    render(<App />);
    await waitFor(() => {
      expect(api).toHaveBeenCalledOnce();
    });

    expect(uploadButton()).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

// FR-016: the browser may bring a page back whole, without a request.
describe('App, when the browser brings the page back', () => {
  afterEach(resetBrowser);

  it('hides the content until the access is confirmed, and gives it back as it was', async () => {
    const session = anAnswerToCome<Response>();
    stubApi({ 'GET /api/session': inTurn(recognised, async () => session.promise) });
    render(<App />);
    await screen.findByRole('button', { name: 'Analyser la photo' });
    const before = uploadButton();

    act(() => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });

    expect(uploadButton()).toBeNull();
    expect(screen.getByText('Ouverture de l’application…')).toBeDefined();
    session.arrive(recognised());
    await waitFor(() => {
      expect(uploadButton()).toBe(before);
    });
  });
});
