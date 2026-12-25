import { createHash } from 'node:crypto';
import { inspect } from 'node:util';

import {
  AccountEmail,
  AccountNotAllowed,
  type Identification,
  type IdentificationFailure,
  IdentityNotProven,
  IdentityProviderUnavailable,
  ReturnAddress,
  SignInAttempt,
} from '@pick-a-book/access-domain';
import { ok, type Result, unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it, vi } from 'vitest';

import { anOpenIdServer } from '../testing/an-openid-server.js';
import { aFingerprint, aSecret } from '../testing/values.js';
import { GoogleIdentityProviderAdapter } from './google-identity-provider.adapter.js';

const client = {
  clientId: 'pick-a-book-client',
  clientSecret: 'the-client-secret',
  callbackUrl: 'https://app.example/api/sign-in/callback',
};

const attempt = SignInAttempt.of({
  id: aFingerprint(),
  state: aSecret(),
  nonce: aSecret(),
  codeVerifier: aSecret(),
  returnAddress: ReturnAddress.startPage(),
  createdAt: new Date('2026-03-01T08:00:00.000Z'),
});

/** The query string Google brings the browser back with. */
const aReturnWith = (parameters: Record<string, string>) =>
  new URLSearchParams({ ...parameters, state: attempt.state.value }).toString();

const aReturn = aReturnWith({ code: 'the-code' });

/** What Google proves about a Gmail account. The library reads the real clock, so it sets the times. */
function claims(changes: Record<string, unknown> = {}): Record<string, unknown> {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: 'https://openid.test',
    aud: client.clientId,
    sub: '1234567890',
    iat: now,
    exp: now + 3600,
    nonce: attempt.nonce.value,
    email: 'une@gmail.com',
    email_verified: true,
    ...changes,
  };
}

/** The class of the failure and its reason: one value to assert on. */
const failureOf = (result: Result<Identification, IdentificationFailure>) =>
  result.ok ? result.value.kind : result.error;

function anAdapter(timeoutSeconds?: number) {
  const google = anOpenIdServer();
  const adapter = new GoogleIdentityProviderAdapter(client, {
    endpoints: google.endpoints,
    fetch: google.fetch,
    timeoutSeconds,
  });
  return { google, adapter };
}

describe('GoogleIdentityProviderAdapter, the way out', () => {
  // specs/005-authentication, FR-006: who the account is, and nothing else of it.
  it('asks Google for the identity alone, and lets the user change account', async () => {
    const adapter = new GoogleIdentityProviderAdapter(client);

    const url = new URL(await adapter.authorizationUrl(attempt));

    expect(`${url.origin}${url.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toStrictEqual({
      response_type: 'code',
      client_id: 'pick-a-book-client',
      redirect_uri: 'https://app.example/api/sign-in/callback',
      scope: 'openid email',
      prompt: 'select_account',
      state: attempt.state.value,
      nonce: attempt.nonce.value,
      code_challenge: createHash('sha256').update(attempt.codeVerifier.value).digest('base64url'),
      code_challenge_method: 'S256',
    });
  });
});

describe('GoogleIdentityProviderAdapter, an account Google vouches for', () => {
  const { google, adapter } = anAdapter();

  it.each([
    ['a Gmail account', { email: 'Une@gmail.com' }, 'une@gmail.com'],
    ['a Workspace account', { email: 'a@asso.example', hd: 'asso.example' }, 'a@asso.example'],
  ])('identifies %s', async (_case, changes, address) => {
    google.willProve(claims(changes));

    const identified = await adapter.identify(aReturn, attempt);

    expect(identified).toStrictEqual(
      ok({ kind: 'identified', account: unwrap(AccountEmail.of(address)) }),
    );
  });

  it('redeems the code with what only this application and this sign-in know', async () => {
    google.willProve(claims());

    await adapter.identify(aReturn, attempt);

    expect(google.received.map((form) => Object.fromEntries(form)).at(-1)).toStrictEqual({
      grant_type: 'authorization_code',
      code: 'the-code',
      redirect_uri: 'https://app.example/api/sign-in/callback',
      code_verifier: attempt.codeVerifier.value,
      client_id: 'pick-a-book-client',
      client_secret: 'the-client-secret',
    });
  });
});

// For another address, Google is no authority: the mailbox may have changed hands since
// (specs/005-authentication/research.md §2).
describe('GoogleIdentityProviderAdapter, an account Google does not vouch for', () => {
  const { google, adapter } = anAdapter();

  it.each([
    ['an address nobody verified', { email_verified: false }],
    ['an address that is neither Gmail nor Workspace', { email: 'une@example.test' }],
    ['a domain that only ends like Gmail', { email: 'une@notgmail.com' }],
    ['an empty Workspace domain', { email: 'une@example.test', hd: '' }],
  ])('refuses %s', async (_case, changes) => {
    google.willProve(claims(changes));

    expect(failureOf(await adapter.identify(aReturn, attempt))).toStrictEqual(
      new AccountNotAllowed(),
    );
  });
});

// Each is a control nobody would see missing: one spec per control.
describe('GoogleIdentityProviderAdapter, a proof that is not one', () => {
  const { google, adapter } = anAdapter();
  const anHourAgo = Math.floor(Date.now() / 1000) - 3600;

  it.each([
    ['the nonce of another sign-in', { nonce: aSecret().value }],
    ['no nonce', { nonce: undefined }],
    ['another audience', { aud: 'another-client' }],
    ['another issuer', { iss: 'https://ailleurs.example' }],
    ['a proof out of date', { iat: anHourAgo - 3600, exp: anHourAgo }],
    ['no address', { email: undefined }],
    ['no word on the address', { email_verified: undefined }],
  ])('refuses %s', async (_case, changes) => {
    google.willProve(claims(changes));

    expect(failureOf(await adapter.identify(aReturn, attempt))).toBeInstanceOf(IdentityNotProven);
  });

  it('refuses an answer that proves nothing at all', async () => {
    google.willAnswer(200, JSON.stringify({ access_token: 'a', token_type: 'Bearer' }));

    expect(failureOf(await adapter.identify(aReturn, attempt))).toBeInstanceOf(IdentityNotProven);
  });

  // Too old, or already redeemed: signing in again is the way out.
  it('refuses a code Google does not know any more', async () => {
    google.willAnswer(400, JSON.stringify({ error: 'invalid_grant' }));

    expect(failureOf(await adapter.identify(aReturn, attempt))).toStrictEqual(
      new IdentityNotProven('invalid_grant'),
    );
  });

  it.each([
    ['the state of another sign-in', `code=the-code&state=${aSecret().value}`],
    ['no code', `state=${attempt.state.value}`],
    ['two codes', `code=a&code=b&state=${attempt.state.value}`],
  ])('refuses a return with %s, without asking Google', async (_case, query) => {
    google.willProve(claims());
    const before = google.received.length;

    expect(failureOf(await adapter.identify(query, attempt))).toBeInstanceOf(IdentityNotProven);
    expect(google.received).toHaveLength(before);
  });
});

describe('GoogleIdentityProviderAdapter, a return without a code', () => {
  const { adapter } = anAdapter();

  it('says the user gave up', async () => {
    const identified = await adapter.identify(aReturnWith({ error: 'access_denied' }), attempt);

    expect(identified).toStrictEqual(ok({ kind: 'given-up' }));
  });

  it.each([
    ['temporarily_unavailable', 'temporarily_unavailable'],
    ['<script>', 'unnamed'],
  ])('says Google failed when it brings back %s', async (error, reason) => {
    expect(failureOf(await adapter.identify(aReturnWith({ error }), attempt))).toStrictEqual(
      new IdentityProviderUnavailable(reason),
    );
  });
});

describe('GoogleIdentityProviderAdapter, a Google that fails', () => {
  const { google, adapter } = anAdapter();

  it.each([
    ['a failure of its own', 503, '{}', 'OAUTH_RESPONSE_IS_NOT_CONFORM'],
    ['a page in place of an answer', 200, '<html>', 'OAUTH_PARSE_ERROR'],
    ['a client it refuses', 401, '{"error":"invalid_client"}', 'invalid_client'],
  ])('says so for %s', async (_case, status, body, reason) => {
    google.willAnswer(status, body);

    expect(failureOf(await adapter.identify(aReturn, attempt))).toStrictEqual(
      new IdentityProviderUnavailable(reason),
    );
  });

  it('says so when the connection breaks', async () => {
    google.willHangUp();

    expect(failureOf(await adapter.identify(aReturn, attempt))).toStrictEqual(
      new IdentityProviderUnavailable('network'),
    );
  });
});

describe('GoogleIdentityProviderAdapter, a Google that is silent', () => {
  const { google, adapter } = anAdapter(0.05);

  it('gives up after a while', async () => {
    google.willStaySilent();

    expect(failureOf(await adapter.identify(aReturn, attempt))).toStrictEqual(
      new IdentityProviderUnavailable('OAUTH_TIMEOUT'),
    );
  });

  // Read where the platform is told: waiting for it would take as long.
  it('waits ten seconds unless it is told otherwise', async () => {
    const deadline = vi.spyOn(AbortSignal, 'timeout');
    google.willHangUp();

    await new GoogleIdentityProviderAdapter(client, {
      endpoints: google.endpoints,
      fetch: google.fetch,
    }).identify(aReturn, attempt);

    expect(deadline).toHaveBeenCalledWith(10_000);
    deadline.mockRestore();
  });
});

describe('GoogleIdentityProviderAdapter, what its failures say', () => {
  const { google, adapter } = anAdapter();
  const exchanged = /the-code|the-client-secret|an-access-token|une@gmail/u;

  /** All that a log could print of a failure. */
  const saidBy = (result: Result<Identification, IdentificationFailure>) => {
    const failure = failureOf(result);
    expect(failure).toBeInstanceOf(Error);
    return inspect(failure, { depth: 10, showHidden: true });
  };

  // specs/005-authentication, FR-010 and FR-012: a failure ends in a log.
  it('never quote the proof they refuse', async () => {
    google.willProve(claims({ aud: 'another-client' }));

    expect(saidBy(await adapter.identify(aReturn, attempt))).not.toMatch(exchanged);
  });

  it('never quote an answer that repeats the exchange', async () => {
    google.willAnswer(
      400,
      JSON.stringify({ error: 'the-code', error_description: 'the-client-secret' }),
    );

    expect(saidBy(await adapter.identify(aReturn, attempt))).not.toMatch(exchanged);
  });
});
