import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './app';
import {
  cutConnection,
  inTurn,
  neverBack,
  openPageAt,
  recognised,
  resetBrowser,
  signInRequired,
  stubApi,
} from './testing/browser';
import type { LeaveFor } from './use-session-actions';

/**
 * Signing in through the shell (specs/005-authentication, US1): the API is a `fetch` double, and
 * leaving for Google is a call the page is handed.
 */
const GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth?state=x';

const uploadScreen = async () => screen.findByRole('button', { name: 'Analyser la photo' });
const pressSignIn = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^Se connecter/u }));
};

describe('App, on a device that is not recognised', () => {
  afterEach(resetBrowser);

  it('waits, then shows the sign-in screen and nothing of the application', async () => {
    const api = stubApi({ 'GET /api/session': signInRequired });
    openPageAt('#/historique');

    render(<App />);

    expect(screen.getByRole('status').textContent).toBe('Ouverture de l’application…');
    await screen.findByRole('heading', { name: 'Connexion' });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(api.mock.calls.map(([url]) => url)).toStrictEqual(['/api/session']);
  });

  // FR-007
  it('leaves for Google, to come back to the page asked for', async () => {
    const api = stubApi({
      'GET /api/session': signInRequired,
      'POST /api/sign-in': () => Response.json({ authorizationUrl: GOOGLE }),
    });
    openPageAt('#/historique');
    const leaveFor = vi.fn<LeaveFor>(neverBack);
    render(<App leaveFor={leaveFor} />);

    await pressSignIn();

    await waitFor(() => {
      expect(leaveFor).toHaveBeenCalledExactlyOnceWith(GOOGLE);
    });
    expect(api.mock.lastCall?.[1]).toMatchObject({ body: '{"returnTo":"#/historique"}' });
  });

  it('goes in at once when the device turns out to be signed in', async () => {
    stubApi({
      'GET /api/session': signInRequired,
      'POST /api/sign-in': () =>
        Response.json({ statusCode: 409, code: 'ALREADY_SIGNED_IN' }, { status: 409 }),
    });
    render(<App />);

    await pressSignIn();

    await expect(uploadScreen()).resolves.toBeDefined();
  });
});

describe('App, when signing in does not go through', () => {
  beforeEach(() => {
    stubApi({ 'GET /api/session': signInRequired });
  });
  afterEach(resetBrowser);

  it('says what went wrong at Google, and takes it out of the address', async () => {
    openPageAt('?signin=refused#/historique');

    render(<App />);

    await screen.findByRole('button', { name: 'Choisir un autre compte' });
    expect(screen.getByRole('alert').textContent).toBe('Ce compte n’a pas accès à l’application.');
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('#/historique');
  });

  it('says so when the API cannot start it', async () => {
    stubApi({ 'GET /api/session': signInRequired, 'POST /api/sign-in': cutConnection });
    render(<App />);

    await pressSignIn();

    await expect(screen.findByRole('alert')).resolves.toHaveProperty(
      'textContent',
      'Impossible de joindre l’application. Vérifiez le réseau puis réessayez.',
    );
    expect(screen.getByRole('button', { name: /^Se connecter/u })).toHaveProperty(
      'disabled',
      false,
    );
  });
});

describe('App, on a new device without a network', () => {
  afterEach(resetBrowser);

  it('speaks of the network rather than of signing in, and tries again', async () => {
    stubApi({ 'GET /api/session': inTurn(cutConnection, recognised) });
    render(<App />);

    await screen.findByRole('alert');
    expect(screen.getByRole('alert').textContent).toBe(
      'Impossible de joindre l’application. Vérifiez le réseau puis réessayez.',
    );
    expect(screen.queryByRole('heading', { name: 'Connexion' })).toBeNull();
    const retry = screen.getByRole('button', { name: 'Réessayer' });
    expect(document.activeElement).toBe(retry);
    fireEvent.click(retry);

    await expect(uploadScreen()).resolves.toBeDefined();
  });
});
