import { describe, expect, it } from 'vitest';

import { errorBodyOf } from '../http/testing/error-body';
import { aRunningAccess } from './testing/running-access';

const { send, doubles } = aRunningAccess();
const forgotten = '__session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure';
const forgottenDevice = `__session=s.${'A'.repeat(43)}`;

/** What a device gets when it asks whether it is recognised. */
const statusOf = async (cookie: string) => (await send('GET', '/session', { cookie })).status;

describe('DELETE /api/session', () => {
  it('closes this device, and leaves the others open', async () => {
    const [phone, tablet] = [await doubles.aSignedInDevice(), await doubles.aSignedInDevice()];

    const response = await send('DELETE', '/session', { cookie: phone });

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toBe(forgotten);
    await expect(statusOf(phone)).resolves.toBe(401);
    await expect(statusOf(tablet)).resolves.toBe(204);
  });

  it.each([
    ['a device already forgotten', forgottenDevice],
    ['a device that holds nothing', undefined],
  ])('answers the same to %s', async (_case, cookie) => {
    const response = await send('DELETE', '/session', { cookie });

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toBe(forgotten);
  });

  // A day after its last use, the guard renews the cookie: the one that empties it has the last word.
  it('forgets a device whose session was about to be renewed', async () => {
    const cookie = await doubles.aSignedInDevice();
    doubles.clock.now = new Date(doubles.clock.now.getTime() + 24 * 60 * 60 * 1000);

    const response = await send('DELETE', '/session', { cookie });

    expect(response.headers.getSetCookie()).toStrictEqual([forgotten]);
  });
});

describe('DELETE /api/sessions', () => {
  it('closes every device, this one included', async () => {
    const [phone, tablet] = [await doubles.aSignedInDevice(), await doubles.aSignedInDevice()];

    const response = await send('DELETE', '/sessions', { cookie: phone });

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toBe(forgotten);
    await expect(statusOf(phone)).resolves.toBe(401);
    await expect(statusOf(tablet)).resolves.toBe(401);
  });

  // Whoever is not recognised could otherwise sign the user out at will.
  it('closes nothing for a device that is not recognised', async () => {
    const tablet = await doubles.aSignedInDevice();

    const response = await send('DELETE', '/sessions', { cookie: forgottenDevice });

    expect(response.status).toBe(401);
    expect((await errorBodyOf(response)).code).toBe('SIGN_IN_REQUIRED');
    await expect(statusOf(tablet)).resolves.toBe(204);
  });
});

describe('signing out from another site', () => {
  it.each(['/session', '/sessions'])('is refused on %s, and closes nothing', async (path) => {
    const cookie = await doubles.aSignedInDevice();

    const response = await send('DELETE', path, {
      cookie,
      origin: 'https://ailleurs.example',
    });

    expect(response.status).toBe(403);
    expect((await errorBodyOf(response)).code).toBe('WRONG_ORIGIN');
    expect(response.headers.get('set-cookie')).toBeNull();
    await expect(statusOf(cookie)).resolves.toBe(204);
  });

  // The origin is checked before the session: another site does not learn whether the device has one.
  it('is refused for its origin first, on a device that is not recognised', async () => {
    const response = await send('DELETE', '/sessions', {
      cookie: forgottenDevice,
      origin: 'https://ailleurs.example',
    });

    expect(response.status).toBe(403);
    expect((await errorBodyOf(response)).code).toBe('WRONG_ORIGIN');
  });
});
