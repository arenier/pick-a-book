import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { keptPhotoIn } from '../features/access/api/kept-photo';
import App from './app';
import { anAnswerToCome } from './testing/answer-to-come';
import {
  navigateTo,
  openPageAt,
  recognised as done,
  resetBrowser,
  signInRequired,
  stubApi,
} from './testing/browser';

/** Closing an access through the shell (specs/005-authentication, US3). */
const press = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name }));
};
const accessLink = () => screen.queryByRole('link', { name: 'Accès' });

describe('App, the way to the access screen', () => {
  afterEach(resetBrowser);

  it.each(['#/', '#/historique'])('is at the foot of %s', async (address) => {
    stubApi();
    openPageAt(address);

    render(<App />);

    await waitFor(() => {
      expect(accessLink()?.getAttribute('href')).toBe('#/acces');
    });
  });

  it('is not on the sign-in screen', async () => {
    stubApi({ 'GET /api/session': signInRequired });
    openPageAt('#/');

    render(<App />);

    await screen.findByRole('heading', { name: 'Connexion' });
    expect(accessLink()).toBeNull();
  });

  it('leads to it, with the link of the shell to a new photo', async () => {
    stubApi();
    openPageAt('#/');
    render(<App />);
    await waitFor(() => {
      expect(accessLink()).not.toBeNull();
    });

    navigateTo('#/acces');

    expect(screen.getByRole('heading', { name: 'Accès' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Analyser la photo' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Nouvelle photo' })).toBeDefined();
  });
});

describe('App, signing out', () => {
  afterEach(resetBrowser);

  it('takes the application away from this device, and says so', async () => {
    stubApi({ 'DELETE /api/session': done });
    openPageAt('#/acces');
    render(<App />);

    await press('Se déconnecter de cet appareil');

    await expect(screen.findByText('Cet appareil est déconnecté.')).resolves.toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Accès' })).toBeNull();
    expect(window.localStorage).toHaveLength(0);
    // Where signing in again leads: back to work, not to the screen that closes the access.
    expect(window.location.hash).toBe('#/');
  });

  // FR-022: one may still be there, left by a sign-in that never ended.
  it('leaves no photo on the device', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    const kept = keptPhotoIn();
    await kept.keep(new File([new Uint8Array([0xff])], 'etagere.jpg', { type: 'image/jpeg' }));
    stubApi({ 'DELETE /api/session': done });
    openPageAt('#/acces');
    render(<App />);

    await press('Se déconnecter de cet appareil');

    await screen.findByText('Cet appareil est déconnecté.');
    await waitFor(async () => {
      await expect(kept.read()).resolves.toBeUndefined();
    });
  });

  it('says every device is out once they are', async () => {
    stubApi({ 'DELETE /api/sessions': done });
    openPageAt('#/acces');
    render(<App />);

    await press('Déconnecter tous les appareils');
    await press('Tout déconnecter');

    await expect(screen.findByText('Tous les appareils sont déconnectés.')).resolves.toBeDefined();
  });
});

describe('App, when signing out does not go through', () => {
  afterEach(resetBrowser);

  // A lost phone would still be in: this device closed nothing.
  it('does not say so when this device had already lost its access', async () => {
    stubApi({ 'DELETE /api/sessions': signInRequired });
    openPageAt('#/acces');
    render(<App />);

    await press('Déconnecter tous les appareils');
    await press('Tout déconnecter');

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Les autres sont peut-être encore connectés',
    );
    expect(screen.queryByText('Tous les appareils sont déconnectés.')).toBeNull();
  });

  it('stays on the screen when nothing was signed out', async () => {
    stubApi({ 'DELETE /api/session': () => Response.json({}, { status: 500 }) });
    openPageAt('#/acces');
    render(<App />);

    await press('Se déconnecter de cet appareil');

    expect((await screen.findByRole('alert')).textContent).toContain(
      'la déconnexion n’est pas confirmée',
    );
    expect(screen.getByRole('heading', { name: 'Accès' })).toBeDefined();
  });
});

describe('App, when signing out fails after the user left the screen', () => {
  afterEach(resetBrowser);

  // `loading-states.md`: nothing the user did is lost to an error.
  it('leaves them the photo they chose meanwhile', async () => {
    const answer = anAnswerToCome<Response>();
    stubApi({ 'DELETE /api/session': async () => answer.promise });
    openPageAt('#/acces');
    render(<App />);
    await press('Se déconnecter de cet appareil');
    navigateTo('#/');
    fireEvent.change(screen.getByLabelText('Photo de l’étagère'), {
      target: {
        files: [new File([new Uint8Array([0xff])], 'etagere.jpg', { type: 'image/jpeg' })],
      },
    });
    answer.arrive(Response.json({}, { status: 500 }));
    await screen.findByRole('alert');

    navigateTo('#/');

    expect(screen.getByRole('img', { name: 'Aperçu de l’étagère choisie' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Analyser la photo' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  // A lost phone is still in: that must be said, wherever the user went meanwhile.
  it('brings them back to it', async () => {
    const answer = anAnswerToCome<Response>();
    stubApi({ 'DELETE /api/sessions': async () => answer.promise });
    openPageAt('#/acces');
    render(<App />);
    await press('Déconnecter tous les appareils');
    await press('Tout déconnecter');
    navigateTo('#/');
    expect(screen.queryByRole('heading', { name: 'Accès' })).toBeNull();

    answer.arrive(Response.json({}, { status: 500 }));

    await expect(screen.findByRole('alert')).resolves.toBeDefined();
    expect(screen.getByRole('heading', { name: 'Accès' })).toBeDefined();
    expect(window.location.hash).toBe('#/acces');
  });
});
