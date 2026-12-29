import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keptPhotoIn } from '../features/access/api/kept-photo';
import { signedInHere } from '../features/access/model/device-marks';
import App from './app';
import {
  cutConnection,
  inTurn,
  navigateTo,
  neverBack,
  recognised,
  resetBrowser,
  signInRequired,
  stubApi,
  type AnswerRequest,
} from './testing/browser';
import type { LeaveFor } from './use-session-actions';

/**
 * A photo chosen before the access is lost, and found again after signing in
 * (specs/005-authentication, FR-009, FR-022).
 */
const GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth?state=x';
const KEPT = 'Votre photo est gardée sur cet appareil. Vous la retrouverez après la connexion.';
const LOST =
  'Votre photo n’a pas pu être gardée pendant la connexion. Reprenez-la ou choisissez-la de nouveau.';

const aPhoto = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'etagere.jpg', {
  type: 'image/jpeg',
});
const sendButton = async () => screen.findByRole('button', { name: 'Analyser la photo' });
const preview = () => screen.queryByRole('img', { name: 'Aperçu de l’étagère choisie' });

function aKnownDevice(): void {
  vi.stubGlobal('indexedDB', new IDBFactory());
  signedInHere.set();
}

/**
 * The user sends a photo from a device whose session was closed elsewhere: let in when the page
 * opens, then refused with `refusal`.
 */
async function sendPhotoTooLate(refusal: AnswerRequest = signInRequired) {
  const api = stubApi({
    'GET /api/session': inTurn(recognised, signInRequired),
    'POST /api/shelf-photos': refusal,
    'POST /api/sign-in': () => Response.json({ authorizationUrl: GOOGLE }),
  });
  const leaveFor = vi.fn<LeaveFor>(neverBack);
  render(<App leaveFor={leaveFor} />);
  fireEvent.change(screen.getByLabelText('Photo de l’étagère'), { target: { files: [aPhoto] } });
  fireEvent.click(await sendButton());
  await screen.findByRole('heading', { name: 'Connexion' });

  /** Touches the button, and lets the page go once the browser is told to leave. */
  const leaveForGoogle = async () => {
    fireEvent.click(screen.getByRole('button', { name: /^Se connecter/u }));
    await waitFor(() => {
      expect(leaveFor).toHaveBeenCalledWith(GOOGLE);
    });
    cleanup();
  };

  return { api, leaveFor, leaveForGoogle };
}

describe('App, a photo sent once the access is lost', () => {
  beforeEach(aKnownDevice);
  afterEach(resetBrowser);

  it('is said to be kept, and is no longer shown', async () => {
    await sendPhotoTooLate();

    await expect(screen.findByText(KEPT)).resolves.toBeDefined();
    expect(preview()).toBeNull();
  });

  // The API refuses it before it has read it all, which a browser may see as a cut connection.
  it('is kept too when the refusal looks like a cut connection', async () => {
    await sendPhotoTooLate(cutConnection);

    await expect(screen.findByText(KEPT)).resolves.toBeDefined();
  });
});

describe('App, leaving for Google with a photo', () => {
  beforeEach(aKnownDevice);
  afterEach(resetBrowser);

  it('waits for it to be on the device', async () => {
    const { leaveFor, leaveForGoogle } = await sendPhotoTooLate();
    const saidWhenLeaving: (string | undefined)[] = [];
    leaveFor.mockImplementation(async () => {
      saidWhenLeaving.push(screen.queryByText(KEPT)?.textContent);
    });

    await leaveForGoogle();

    expect(saidWhenLeaving).toStrictEqual([KEPT]);
  });
});

// The camera of a phone stays open while the access is checked, for as long as the API wakes up.
describe('App, a photo taken while the access is refused', () => {
  beforeEach(aKnownDevice);
  afterEach(resetBrowser);

  it('is kept, though the upload screen is gone', async () => {
    stubApi({ 'GET /api/session': signInRequired });
    render(<App />);
    const input = screen.getByLabelText('Photo de l’étagère');
    await screen.findByRole('heading', { name: 'Connexion' });

    fireEvent.change(input, { target: { files: [aPhoto] } });

    await expect(screen.findByText(KEPT)).resolves.toBeDefined();
  });
});

describe('App, that photo once the user is back from Google', () => {
  beforeEach(aKnownDevice);
  afterEach(resetBrowser);

  it('is ready to be analysed, and is not sent by itself', async () => {
    const { leaveForGoogle } = await sendPhotoTooLate();
    await leaveForGoogle();
    const api = stubApi();

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    await expect(sendButton()).resolves.toHaveProperty('disabled', false);
    expect(preview()).not.toBeNull();
    expect(api.mock.calls.map(([url]) => url)).toStrictEqual(['/api/session']);
    // FR-022: let in, the user has it on the page, and the device no longer needs it.
    expect(window.sessionStorage).toHaveLength(0);
    await waitFor(async () => {
      await expect(keptPhotoIn().read()).resolves.toBeUndefined();
    });
  });

  // The screen says it is kept on the device: it has to outlive the page.
  it('is still there after a reload of the sign-in screen', async () => {
    const { leaveForGoogle } = await sendPhotoTooLate();
    await leaveForGoogle();
    stubApi({ 'GET /api/session': signInRequired });
    render(<App />);
    await screen.findByText(KEPT);
    cleanup();

    stubApi();
    render(<App />);

    await expect(sendButton()).resolves.toHaveProperty('disabled', false);
    expect(preview()).not.toBeNull();
  });
});

describe('App, that photo as long as the user is not let in', () => {
  beforeEach(aKnownDevice);
  afterEach(resetBrowser);

  it('is still kept when the user gives up at Google', async () => {
    const { leaveForGoogle } = await sendPhotoTooLate();
    await leaveForGoogle();
    stubApi({ 'GET /api/session': signInRequired });

    render(<App />);

    await expect(screen.findByText(KEPT)).resolves.toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('brings the user back to it, whatever page the address names meanwhile', async () => {
    const { leaveForGoogle, api } = await sendPhotoTooLate();
    navigateTo('#/historique');

    await leaveForGoogle();

    expect(api.mock.lastCall?.[1]).toMatchObject({ body: '{"returnTo":"#/"}' });
  });
});

describe('App, that photo when the device no longer has it', () => {
  beforeEach(aKnownDevice);
  afterEach(resetBrowser);

  it('is not said to be kept', async () => {
    const { leaveForGoogle } = await sendPhotoTooLate();
    await leaveForGoogle();
    vi.stubGlobal('indexedDB', new IDBFactory());
    const api = stubApi({ 'GET /api/session': signInRequired });

    render(<App />);
    await screen.findByRole('heading', { name: 'Connexion' });
    // Read by then: the copy is asked for as soon as the page opens, before the API answers this.
    fireEvent.click(screen.getByRole('button', { name: /^Se connecter/u }));
    await waitFor(() => {
      expect(api).toHaveBeenCalledTimes(2);
    });

    expect(screen.queryByText(KEPT)).toBeNull();
  });

  it('is said to be lost when the device could not keep it', async () => {
    const { leaveForGoogle } = await sendPhotoTooLate();
    await leaveForGoogle();
    vi.stubGlobal('indexedDB', new IDBFactory());
    stubApi();

    render(<App />);

    await expect(screen.findByRole('alert')).resolves.toHaveProperty('textContent', LOST);
    await expect(sendButton()).resolves.toHaveProperty('disabled', true);
  });
});

describe('App, a photo there is no more need to keep', () => {
  beforeEach(aKnownDevice);
  afterEach(resetBrowser);

  // Stored, then refused at its analysis: it is in the history, and sent again it would be paid twice.
  it('is not said to be kept once it is stored', async () => {
    stubApi({
      'GET /api/session': inTurn(recognised, signInRequired),
      'POST /api/shelf-photos': () => Response.json({ id: 'an-id' }, { status: 201 }),
      'POST /api/shelf-photos/an-id/scan': signInRequired,
    });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Photo de l’étagère'), { target: { files: [aPhoto] } });

    fireEvent.click(await sendButton());

    await screen.findByRole('heading', { name: 'Connexion' });
    expect(window.sessionStorage).toHaveLength(0);
    expect(screen.queryByText(KEPT)).toBeNull();
  });

  it('is not said to be kept once left for another screen', async () => {
    stubApi({
      'GET /api/session': inTurn(recognised, signInRequired),
      'GET /api/shelf-photos': signInRequired,
    });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Photo de l’étagère'), { target: { files: [aPhoto] } });

    navigateTo('#/historique');

    await screen.findByRole('heading', { name: 'Connexion' });
    expect(screen.queryByText(KEPT)).toBeNull();
  });
});
