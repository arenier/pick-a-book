import { describe, expect, it, vi } from 'vitest';

import { readSession, signOut, signOutEverywhere, startSignIn } from './access-api';

const PAGE = 'https://app.example.test';
const GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth?state=x';

const refusal = (status: number, code: string) =>
  Response.json({ statusCode: status, message: 'in English', code }, { status });
const answering = (response: () => Response) => vi.fn<typeof fetch>(async () => response());
const cut: typeof fetch = async () => {
  throw new TypeError('Failed to fetch');
};

describe('readSession', () => {
  it('recognises the device', async () => {
    const send = answering(() => new Response(null, { status: 204 }));

    await expect(readSession({ fetch: send })).resolves.toStrictEqual({ status: 'recognised' });
    expect(send.mock.calls[0]?.[0]).toBe('/api/session');
  });

  it('does not recognise a device that has to sign in', async () => {
    const send = answering(() => refusal(401, 'SIGN_IN_REQUIRED'));

    await expect(readSession({ fetch: send })).resolves.toStrictEqual({ status: 'unknown' });
  });

  it.each([
    ['offline', 'nothing answers', cut],
    ['rateLimited', 'too much was asked', answering(() => refusal(429, 'TOO_MANY_REQUESTS'))],
    ['failed', 'the API is down', answering(() => new Response('<html>', { status: 502 }))],
    // Not the API's own refusal: it says nothing of the device.
    ['failed', 'something else refuses', answering(() => new Response(null, { status: 401 }))],
    ['failed', 'a page answers in its place', answering(() => new Response('<html>'))],
  ])('says « %s » when %s', async (failure, _when, send) => {
    await expect(readSession({ fetch: send })).resolves.toStrictEqual({ status: 'error', failure });
  });
});

describe('startSignIn', () => {
  it('gives the address of Google, for the page to come back to', async () => {
    const send = answering(() => Response.json({ authorizationUrl: GOOGLE }));

    await expect(
      startSignIn('#/historique', { fetch: send, pageOrigin: PAGE }),
    ).resolves.toStrictEqual({ status: 'started', authorizationUrl: GOOGLE });
    expect(send).toHaveBeenCalledWith(
      '/api/sign-in',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"returnTo":"#/historique"}',
      }),
    );
  });

  it('says so when the device is signed in already', async () => {
    const send = answering(() => refusal(409, 'ALREADY_SIGNED_IN'));

    await expect(startSignIn('#/', { fetch: send, pageOrigin: PAGE })).resolves.toStrictEqual({
      status: 'alreadySignedIn',
    });
  });

  // The fake sign-in of development answers at the address of the page (research.md §3).
  it('follows an address of the page itself, without https', async () => {
    const back = 'http://localhost:4200/api/sign-in/callback?state=x';
    const send = answering(() => Response.json({ authorizationUrl: back }));

    await expect(
      startSignIn('#/', { fetch: send, pageOrigin: 'http://localhost:4200' }),
    ).resolves.toStrictEqual({ status: 'started', authorizationUrl: back });
  });
});

describe('startSignIn, when it cannot be followed', () => {
  it.each([
    ['an address without https', { authorizationUrl: 'http://accounts.google.com/auth' }],
    ['an address that runs a script', { authorizationUrl: 'javascript:alert(1)' }],
    ['a value that is no address', { authorizationUrl: 'accounts.google.com' }],
    ['no address', {}],
  ])('refuses %s', async (_what, body) => {
    const send = answering(() => Response.json(body));

    await expect(startSignIn('#/', { fetch: send, pageOrigin: PAGE })).resolves.toStrictEqual({
      status: 'error',
      failure: 'failed',
    });
  });

  it.each([
    ['offline', cut],
    ['rateLimited', answering(() => refusal(429, 'TOO_MANY_REQUESTS'))],
    ['failed', answering(() => refusal(403, 'WRONG_ORIGIN'))],
  ])('says « %s »', async (failure, send) => {
    await expect(startSignIn('#/', { fetch: send, pageOrigin: PAGE })).resolves.toStrictEqual({
      status: 'error',
      failure,
    });
  });
});

describe('signOut', () => {
  it('signs this device out', async () => {
    const send = answering(() => new Response(null, { status: 204 }));

    await expect(signOut({ fetch: send })).resolves.toStrictEqual({ status: 'signedOut' });
    expect(send).toHaveBeenCalledWith(
      '/api/session',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('has nothing left to do on a device already forgotten', async () => {
    const send = answering(() => refusal(401, 'SIGN_IN_REQUIRED'));

    await expect(signOut({ fetch: send })).resolves.toStrictEqual({ status: 'signedOut' });
  });

  it('says it could not when nothing answers', async () => {
    await expect(signOut({ fetch: cut })).resolves.toStrictEqual({
      status: 'error',
      failure: 'offline',
    });
  });
});

describe('signOutEverywhere', () => {
  it('signs every device out', async () => {
    const send = answering(() => new Response(null, { status: 204 }));

    await expect(signOutEverywhere({ fetch: send })).resolves.toStrictEqual({
      status: 'signedOut',
    });
    expect(send).toHaveBeenCalledWith(
      '/api/sessions',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  // The route is closed: a device already forgotten closed nothing, and a lost phone is still in.
  it('does not claim the others are out when this device was no longer recognised', async () => {
    const send = answering(() => refusal(401, 'SIGN_IN_REQUIRED'));

    await expect(signOutEverywhere({ fetch: send })).resolves.toStrictEqual({
      status: 'notRecognised',
    });
  });

  it('says it could not when the API fails', async () => {
    const send = answering(() => refusal(500, 'INTERNAL'));

    await expect(signOutEverywhere({ fetch: send })).resolves.toStrictEqual({
      status: 'error',
      failure: 'failed',
    });
  });
});

const silent: typeof fetch = async (_url, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      reject(new DOMException('The operation timed out.', 'TimeoutError'));
    });
  });

// Every wait has an exit (`loading-states.md`).
describe('the access API, facing a server that never answers', () => {
  it.each([
    ['readSession', readSession],
    [
      'startSignIn',
      async (options: Parameters<typeof readSession>[0]) => startSignIn('#/', options),
    ],
    ['signOut', signOut],
    ['signOutEverywhere', signOutEverywhere],
  ])('gives up after thirty seconds in %s', async (_name, ask) => {
    const waits: number[] = [];
    const timeout = (ms: number) => {
      waits.push(ms);
      return AbortSignal.timeout(1);
    };

    await expect(ask({ fetch: silent, timeout })).resolves.toStrictEqual({
      status: 'error',
      failure: 'offline',
    });
    expect(waits).toStrictEqual([30_000]);
  });
});
