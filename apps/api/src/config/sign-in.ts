import { AccountEmail, AllowedAccounts } from '@pick-a-book/access-domain';
import { STUB_ACCOUNT } from '@pick-a-book/access-infrastructure';
import { unwrap } from '@pick-a-book/shared-result';

import type { NodeEnvironment } from './environment';

/**
 * Who says which account signs in (ADR 0017). `stub` signs everybody in as one made-up account, with
 * no network: the default outside production, which refuses it.
 */
const SIGN_IN_PROVIDERS = ['google', 'stub'] as const;

export type SignInProviderConfiguration =
  | { readonly provider: 'stub' }
  | { readonly provider: 'google'; readonly clientId: string; readonly clientSecret: string };

export type SignInConfiguration = SignInProviderConfiguration & {
  /** The accounts let in. Personal data: never repeated in a message. */
  readonly allowedAccounts: AllowedAccounts;
};

type Read = (name: string) => string | undefined;

/**
 * How devices sign in, and the accounts let in. In production, everything is required
 * (specs/005-authentication, FR-013): an application nobody can enter, or that anybody can, does not
 * start. What is missing or wrong is added to `problems`.
 */
export function readSignIn(
  read: Read,
  nodeEnv: NodeEnvironment,
  problems: string[],
): SignInConfiguration {
  const signIn = readProvider(read, nodeEnv, problems);
  const listed = read('ALLOWED_ACCOUNTS');
  if (listed === undefined && signIn.provider === 'google') {
    problems.push('ALLOWED_ACCOUNTS is required and is not set (SIGN_IN_PROVIDER=google)');
  }

  return { ...signIn, allowedAccounts: readAllowedAccounts(listed ?? STUB_ACCOUNT, problems) };
}

function readProvider(
  read: Read,
  nodeEnv: NodeEnvironment,
  problems: string[],
): SignInProviderConfiguration {
  const configured = read('SIGN_IN_PROVIDER');
  if (configured === undefined && nodeEnv === 'production') {
    problems.push('SIGN_IN_PROVIDER is required in production and is not set');
    return { provider: 'stub' };
  }

  const raw = configured ?? 'stub';
  const provider = SIGN_IN_PROVIDERS.find((candidate) => candidate === raw);
  if (provider === undefined) {
    problems.push(`SIGN_IN_PROVIDER is "${raw}" — expected one of ${SIGN_IN_PROVIDERS.join(', ')}`);
    return { provider: 'stub' };
  }
  if (provider === 'stub') {
    if (nodeEnv === 'production') {
      problems.push('SIGN_IN_PROVIDER must be "google" in production — it is "stub"');
    }
    return { provider };
  }

  return {
    provider,
    clientId: readCredential('GOOGLE_OAUTH_CLIENT_ID', read, problems),
    clientSecret: readCredential('GOOGLE_OAUTH_CLIENT_SECRET', read, problems),
  };
}

function readCredential(name: string, read: Read, problems: string[]): string {
  const value = read(name);
  if (value === undefined) {
    problems.push(`${name} is required and is not set (SIGN_IN_PROVIDER=google)`);
  }
  // The blank never escapes: a non-empty `problems` throws before the caller returns.
  return value ?? '';
}

/** Addresses separated by commas. A wrong one is named by its rank: the message ends in a log. */
function readAllowedAccounts(listed: string, problems: string[]): AllowedAccounts {
  const accounts: AccountEmail[] = [];
  const entries = listed.split(',').filter((entry) => entry.trim() !== '');
  for (const [index, entry] of entries.entries()) {
    const account = AccountEmail.of(entry);
    if (account.ok) {
      accounts.push(account.value);
    } else {
      problems.push(`ALLOWED_ACCOUNTS: entry ${index + 1} is not an address`);
    }
  }
  if (entries.length === 0) {
    problems.push('ALLOWED_ACCOUNTS names no account');
  }

  const allowed = AllowedAccounts.of(accounts);
  // The fallback never escapes: a non-empty `problems` throws before the caller returns.
  return allowed.ok
    ? allowed.value
    : unwrap(AllowedAccounts.of([unwrap(AccountEmail.of(STUB_ACCOUNT))]));
}
