import {
  AccountEmail,
  AccountNotAllowed,
  type IdentificationFailure,
  IdentityNotProven,
  IdentityProviderUnavailable,
} from '@pick-a-book/access-domain';
import { err, ok, unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { front, theReader } from './testing/access-doubles';
import { aRunningAccess, cookieOf } from './testing/running-access';

const { send, doubles, log } = aRunningAccess();

/** A browser that left for the provider from the history: its cookie, and the state it left with. */
async function aBrowserThatLeft() {
  const response = await send('POST', '/sign-in', { body: { returnTo: '#/historique' } });
  const body: unknown = await response.json();
  return {
    cookie: cookieOf(response),
    state: /state=(?<state>[\w-]{43})/u.exec(JSON.stringify(body))?.groups?.['state'] ?? '',
  };
}

/** Brings a browser back from the provider: no `Origin`, a page of another site sent it. */
const comeBack = async (cookie: string | undefined, state: string) =>
  send('GET', `/sign-in/callback?code=the-code&state=${state}`, { cookie, origin: null });

/** Where the browser lands, and what becomes of its cookie. */
const landingOf = (response: Response) => ({
  status: response.status,
  location: response.headers.get('location'),
  cookie: response.headers.get('set-cookie'),
});

const forgotten = '__session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure';

describe('GET /api/sign-in/callback, an allowed account', () => {
  it('lands where the user was going, recognised', async () => {
    doubles.provider.willAnswer(theReader);
    const { cookie, state } = await aBrowserThatLeft();

    const response = await comeBack(cookie, state);

    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(`${front}/#/historique`);
    expect(cookieOf(response)).toMatch(/^__session=s\.[\w-]{43}$/u);
    const session = await send('GET', '/session', { cookie: cookieOf(response) });
    expect(session.status).toBe(204);
  });

  it('hands the whole return over to the provider, as it came', async () => {
    doubles.provider.willAnswer(theReader);
    const { cookie, state } = await aBrowserThatLeft();
    const query = `state=${state}&code=4%2F0A&scope=openid?email`;

    await send('GET', `/sign-in/callback?${query}`, { cookie, origin: null });

    expect(doubles.provider.returns.at(-1)?.query).toBe(query);
  });

  // « Retour », then « Recharger »: the device is recognised by then.
  it('takes a recognised device in without a word, and leaves its session alone', async () => {
    const cookie = await doubles.aSignedInDevice();

    const response = await comeBack(cookie, 'A'.repeat(43));

    expect(landingOf(response)).toStrictEqual({
      status: 303,
      location: `${front}/#/`,
      cookie: null,
    });
  });
});

describe('GET /api/sign-in/callback, nobody let in', () => {
  it('says nothing to a user who gave up', async () => {
    doubles.provider.willAnswer(async () => ok({ kind: 'given-up' }));
    const { cookie, state } = await aBrowserThatLeft();

    expect(landingOf(await comeBack(cookie, state))).toStrictEqual({
      status: 303,
      location: `${front}/#/historique`,
      cookie: forgotten,
    });
  });

  it('tells an account that is not on the list', async () => {
    const stranger = unwrap(AccountEmail.of('inconnu@example.test'));
    doubles.provider.willAnswer(async () => ok({ kind: 'identified', account: stranger }));
    const { cookie, state } = await aBrowserThatLeft();

    expect(landingOf(await comeBack(cookie, state))).toStrictEqual({
      status: 303,
      location: `${front}/?signin=refused#/historique`,
      cookie: forgotten,
    });
  });

  it.each<[string, IdentificationFailure, string]>([
    ['an address nobody vouches for', new AccountNotAllowed(), '/?signin=refused#/historique'],
    [
      'a silent provider',
      new IdentityProviderUnavailable('OAUTH_TIMEOUT'),
      '/?signin=unavailable#/historique',
    ],
    ['a proof that is not one', new IdentityNotProven('nonce'), '/?signin=expired#/'],
  ])('tells %s', async (_case, failure, landing) => {
    doubles.provider.willAnswer(async () => err(failure));
    const { cookie, state } = await aBrowserThatLeft();

    expect(landingOf(await comeBack(cookie, state))).toStrictEqual({
      status: 303,
      location: `${front}${landing}`,
      cookie: forgotten,
    });
  });
});

describe('GET /api/sign-in/callback, a return that matches no sign-in', () => {
  const expired = { status: 303, location: `${front}/?signin=expired#/`, cookie: null };

  it('refuses a return that is played again', async () => {
    doubles.provider.willAnswer(theReader);
    const { cookie, state } = await aBrowserThatLeft();
    await comeBack(cookie, state);

    expect(landingOf(await comeBack(cookie, state))).toStrictEqual(expired);
  });

  it('refuses a browser that holds nothing', async () => {
    const { state } = await aBrowserThatLeft();

    expect(landingOf(await comeBack(undefined, state))).toStrictEqual(expired);
  });

  it('refuses a return ten minutes late', async () => {
    const { cookie, state } = await aBrowserThatLeft();
    doubles.clock.now = new Date(doubles.clock.now.getTime() + 10 * 60 * 1000);

    expect(landingOf(await comeBack(cookie, state))).toStrictEqual(expired);
  });

  // The second tab took the cookie over: the first one's return fails, and must not end the second's.
  it('leaves the sign-in of the second tab under way when the first comes back', async () => {
    doubles.provider.willAnswer(theReader);
    const firstTab = await aBrowserThatLeft();
    const secondTab = await aBrowserThatLeft();

    expect(landingOf(await comeBack(secondTab.cookie, firstTab.state))).toStrictEqual(expired);

    const completed = await comeBack(secondTab.cookie, secondTab.state);
    expect(completed.headers.get('location')).toBe(`${front}/#/historique`);
  });
});

describe('GET /api/sign-in/callback, a failure of ours', () => {
  it('lands on the front too, and tells the operator', async () => {
    doubles.provider.willAnswer(async () => {
      throw new Error('the database is down');
    });
    const { cookie, state } = await aBrowserThatLeft();

    expect(landingOf(await comeBack(cookie, state))).toStrictEqual({
      status: 303,
      location: `${front}/?signin=failed#/`,
      cookie: null,
    });
    const errors = log.lines().filter((line) => line['severity'] === 'ERROR');
    expect(errors.map((line) => line['message'])).toStrictEqual(['the database is down']);
  });
});

describe('GET /api/sign-in/callback, the logs', () => {
  // specs/005-authentication, FR-010 and FR-012.
  it('hold nothing of the return, of the cookie or of the account', async () => {
    doubles.provider.willAnswer(theReader);
    const { cookie, state } = await aBrowserThatLeft();
    const completed = await comeBack(cookie, state);
    doubles.provider.willAnswer(async () => err(new IdentityNotProven('nonce')));
    const refused = await aBrowserThatLeft();
    await comeBack(refused.cookie, refused.state);

    const logged = log.text();
    expect(logged).toContain('The identity is not proven: nonce');
    for (const secret of ['the-code', state, cookie, cookieOf(completed), 'lectrice']) {
      expect(logged).not.toContain(secret);
    }
  });
});
