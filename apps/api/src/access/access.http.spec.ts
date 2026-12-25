import { beforeEach, describe, expect, it } from 'vitest';

import { errorBodyOf } from '../http/testing/error-body';
import { front } from './testing/access-doubles';
import { aRunningAccess, cookieOf } from './testing/running-access';

const { send, doubles } = aRunningAccess();
const unknownDevice = `__session=s.${'A'.repeat(43)}`;

/** What a refusal says: its status, its code, and whether it touched the cookie. */
const refusalOf = async (response: Response) => ({
  status: response.status,
  code: (await errorBodyOf(response)).code,
  cookie: response.headers.get('set-cookie'),
});

describe('GET /api/session', () => {
  it('says the device is recognised', async () => {
    const response = await send('GET', '/session', {
      cookie: await doubles.aSignedInDevice(),
    });

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it.each([
    ['holds nothing', undefined],
    ['holds a session nobody opened', unknownDevice],
    ['is only signing in', `__session=p.${'A'.repeat(43)}`],
  ])('refuses a device that %s', async (_case, cookie) => {
    const response = await send('GET', '/session', { cookie });

    await expect(refusalOf(response)).resolves.toStrictEqual({
      status: 401,
      code: 'SIGN_IN_REQUIRED',
      cookie: null,
    });
  });

  it('asks the database nothing for a cookie that holds no session', async () => {
    const before = doubles.sessions.reads;

    await send('GET', '/session', { cookie: '__session=s.guess' });
    await send('GET', '/session', { cookie: `${unknownDevice}; ${unknownDevice}` });

    expect(doubles.sessions.reads).toBe(before);
  });
});

// 180 days from the last use, written down once a day (ADR 0017).
describe('GET /api/session, day after day', () => {
  it('hands the same session out again once a day, and only once', async () => {
    const cookie = await doubles.aSignedInDevice();
    doubles.clock.now = new Date(doubles.clock.now.getTime() + 24 * 60 * 60 * 1000);

    const first = await send('GET', '/session', { cookie });
    const second = await send('GET', '/session', { cookie });

    expect(first.status).toBe(204);
    expect(cookieOf(first)).toBe(cookie);
    expect(second.status).toBe(204);
    expect(second.headers.get('set-cookie')).toBeNull();
  });
});

/** Where the sign-ins under way come back to. */
const addressesKept = () =>
  [...doubles.attempts.attempts.values()].map((attempt) => attempt.returnAddress.value);

describe('POST /api/sign-in', () => {
  beforeEach(async () => {
    await doubles.attempts.deleteAll();
  });

  it('says where to sign in, and has the browser hold the sign-in', async () => {
    const response = await send('POST', '/sign-in', { body: { returnTo: '#/historique' } });

    expect(response.status).toBe(200);
    expect(cookieOf(response)).toMatch(/^__session=p\.[\w-]{43}$/u);
    const states = [...doubles.attempts.attempts.values()].map(({ state }) => state.value);
    await expect(response.json()).resolves.toStrictEqual({
      authorizationUrl: `https://provider.example/sign-in?state=${states.join()}`,
    });
    expect(addressesKept()).toStrictEqual(['#/historique']);
  });

  it.each([
    ['another site', { returnTo: 'https://ailleurs.example' }],
    ['something that is no text', { returnTo: { a: 1 } }],
    ['nothing', {}],
    ['no body at all', undefined],
  ])('comes back to the start page when it is given %s', async (_case, body) => {
    const response = await send('POST', '/sign-in', { body });

    expect(response.status).toBe(200);
    expect(addressesKept()).toStrictEqual(['#/']);
  });
});

describe('POST /api/sign-in, refused', () => {
  beforeEach(async () => {
    await doubles.attempts.deleteAll();
  });

  // A page of another site could otherwise have the user sign in again, over their session.
  it('leaves the session of a recognised device alone', async () => {
    const cookie = await doubles.aSignedInDevice();

    const response = await send('POST', '/sign-in', { cookie, body: {} });

    await expect(refusalOf(response)).resolves.toStrictEqual({
      status: 409,
      code: 'ALREADY_SIGNED_IN',
      cookie: null,
    });
    expect(addressesKept()).toStrictEqual([]);
    expect((await send('GET', '/session', { cookie })).status).toBe(204);
  });

  it.each([
    ['another site', 'https://ailleurs.example'],
    ['a site whose name starts like the front', `${front}.ailleurs.example`],
    ['a page that hides its own', 'null'],
    ['a caller that says nothing', null],
  ])('starts nothing for %s', async (_case, origin) => {
    const response = await send('POST', '/sign-in', { origin, body: {} });

    await expect(refusalOf(response)).resolves.toStrictEqual({
      status: 403,
      code: 'WRONG_ORIGIN',
      cookie: null,
    });
    expect(addressesKept()).toStrictEqual([]);
  });
});
