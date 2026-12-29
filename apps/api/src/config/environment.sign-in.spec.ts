import { describe, expect, it } from 'vitest';

import { loadEnvironment } from './environment';

const local = {
  DATABASE_URL: 'postgresql://user:secret@localhost:5433/db',
  BUCKET_NAME: 'pick-a-book-photos',
} satisfies NodeJS.ProcessEnv;

const google = {
  SIGN_IN_PROVIDER: 'google',
  GOOGLE_OAUTH_CLIENT_ID: 'a-client',
  GOOGLE_OAUTH_CLIENT_SECRET: 'a-client-secret',
  ALLOWED_ACCOUNTS: 'lectrice@example.test',
} satisfies NodeJS.ProcessEnv;

const production = {
  ...local,
  ...google,
  NODE_ENV: 'production',
  WEB_ORIGIN: 'https://front.example',
  SHELF_SCANNER_PROVIDER: 'gemini',
  GEMINI_API_KEY: 'gemini-key',
  BIBLIOGRAPHIC_CATALOG_PROVIDER: 'bnf',
} satisfies NodeJS.ProcessEnv;

const signInOf = (source: NodeJS.ProcessEnv) => loadEnvironment(source).signIn;
const accountsOf = (source: NodeJS.ProcessEnv) =>
  signInOf(source).allowedAccounts.accounts.map((account) => account.value);

/** What a boot that fails prints. */
function refusalOf(source: NodeJS.ProcessEnv): string {
  try {
    loadEnvironment(source);
  } catch (error) {
    return String(error);
  }
  return 'it boots';
}

// A fresh checkout signs in with no account at Google's, as nobody real.
describe('loadEnvironment, sign-in outside production', () => {
  it('uses the stub, and lets its account in', () => {
    expect(signInOf(local).provider).toBe('stub');
    expect(accountsOf(local)).toStrictEqual(['dev@example.test']);
  });

  it('keeps the stub with another list, to see its account refused', () => {
    expect(accountsOf({ ...local, ALLOWED_ACCOUNTS: 'ami@example.test' })).toStrictEqual([
      'ami@example.test',
    ]);
  });

  it('signs in with Google when it is told to', () => {
    const { allowedAccounts: _accounts, ...signIn } = signInOf({ ...local, ...google });

    expect(signIn).toStrictEqual({
      provider: 'google',
      clientId: 'a-client',
      clientSecret: 'a-client-secret',
    });
  });

  it('refuses a provider it does not know, naming the ones it does', () => {
    expect(refusalOf({ ...local, SIGN_IN_PROVIDER: 'facebook' })).toMatch(
      /SIGN_IN_PROVIDER is "facebook" — expected one of google, stub/u,
    );
  });
});

describe('loadEnvironment, the allowed accounts', () => {
  it('reads several, separated by commas, however they are spaced', () => {
    expect(
      accountsOf({ ...production, ALLOWED_ACCOUNTS: ' Lectrice@Example.test ,ami@example.test, ' }),
    ).toStrictEqual(['lectrice@example.test', 'ami@example.test']);
  });

  // The message ends in the log of the revision, and an address is personal data
  // (specs/005-authentication, FR-012).
  it('says which one is no address, without repeating it', () => {
    const refusal = refusalOf({
      ...production,
      ALLOWED_ACCOUNTS: 'lectrice@example.test, ami.example.test',
    });

    expect(refusal).toContain('ALLOWED_ACCOUNTS: entry 2 is not an address');
    expect(refusal).not.toMatch(/lectrice|ami/u);
  });

  it('refuses a list of nothing', () => {
    expect(refusalOf({ ...production, ALLOWED_ACCOUNTS: ' , ' })).toContain(
      'ALLOWED_ACCOUNTS names no account',
    );
  });
});

// specs/005-authentication, FR-013: an application that nobody can enter, or that anybody can, does
// not start.
describe('loadEnvironment, sign-in in production', () => {
  it('starts with Google and an allowed account', () => {
    expect(signInOf(production).provider).toBe('google');
  });

  it.each([
    'SIGN_IN_PROVIDER',
    'GOOGLE_OAUTH_CLIENT_ID',
    'GOOGLE_OAUTH_CLIENT_SECRET',
    'ALLOWED_ACCOUNTS',
  ])('refuses to start without %s, naming it', (variable) => {
    expect(refusalOf({ ...production, [variable]: ' ' })).toMatch(
      new RegExp(`${variable} is required`, 'u'),
    );
  });

  it('refuses to start with the stub', () => {
    expect(refusalOf({ ...production, SIGN_IN_PROVIDER: 'stub' })).toMatch(
      /SIGN_IN_PROVIDER must be "google" in production — it is "stub"/u,
    );
  });
});
