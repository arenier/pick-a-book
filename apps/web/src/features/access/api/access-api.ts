import type { AccessFailure, SessionAnswer } from '../model/access-state';
import { ask, codeOf, failureOf, isSignInRequired, type ApiOptions } from './http';

/*
 * The routes of specs/005-authentication/contracts/access-api.md. None rejects, and none answers a
 * sentence: a failure is a kind the screen words (ADR 0011).
 */

/** Whether this device is recognised (`GET /session`). */
export async function readSession(options: ApiOptions = {}): Promise<SessionAnswer> {
  const answer = await ask(options, '/session', {});
  if (answer.reached && answer.status === 204) {
    return { status: 'recognised' };
  }

  return isSignInRequired(answer)
    ? { status: 'unknown' }
    : { status: 'error', failure: failureOf(answer) };
}

export type SignInStart =
  | { readonly status: 'started'; readonly authorizationUrl: string }
  | { readonly status: 'alreadySignedIn' }
  | { readonly status: 'error'; readonly failure: AccessFailure };

export interface SignInOptions extends ApiOptions {
  /** The origin of the page: the browser's, unless a spec hands one in. */
  readonly pageOrigin?: string;
}

/**
 * Starts a sign-in (`POST /sign-in`), and gives the address where to follow it. `returnTo` is the
 * fragment to come back to.
 */
export async function startSignIn(
  returnTo: string,
  options: SignInOptions = {},
): Promise<SignInStart> {
  const answer = await ask(options, '/sign-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ returnTo }),
  });
  if (answer.reached && answer.status === 409 && codeOf(answer.body) === 'ALREADY_SIGNED_IN') {
    return { status: 'alreadySignedIn' };
  }

  const authorizationUrl =
    answer.reached && answer.status === 200 ? authorizationUrlIn(answer.body) : undefined;

  return authorizationUrl !== undefined &&
    mayBeFollowed(authorizationUrl, options.pageOrigin ?? window.location.origin)
    ? { status: 'started', authorizationUrl }
    : { status: 'error', failure: failureOf(answer) };
}

export type SignOutAnswer =
  | { readonly status: 'signedOut' }
  | { readonly status: 'error'; readonly failure: AccessFailure };

/** Signs this device out (`DELETE /session`). One already forgotten has nothing left to close. */
export async function signOut(options: ApiOptions = {}): Promise<SignOutAnswer> {
  const answer = await ask(options, '/session', { method: 'DELETE' });

  return (answer.reached && answer.status === 204) || isSignInRequired(answer)
    ? { status: 'signedOut' }
    : { status: 'error', failure: failureOf(answer) };
}

/**
 * Signs every device out (`DELETE /sessions`). `notRecognised`: this device had already lost its
 * access, so it closed nothing, and the others are still signed in.
 */
export async function signOutEverywhere(
  options: ApiOptions = {},
): Promise<SignOutAnswer | { readonly status: 'notRecognised' }> {
  const answer = await ask(options, '/sessions', { method: 'DELETE' });
  if (isSignInRequired(answer)) {
    return { status: 'notRecognised' };
  }

  return answer.reached && answer.status === 204
    ? { status: 'signedOut' }
    : { status: 'error', failure: failureOf(answer) };
}

function authorizationUrlIn(body: unknown): string | undefined {
  return typeof body === 'object' &&
    body !== null &&
    'authorizationUrl' in body &&
    typeof body.authorizationUrl === 'string'
    ? body.authorizationUrl
    : undefined;
}

/**
 * Only `https`, or the address of the page itself: that is where the fake sign-in of development
 * answers, without `https`.
 */
function mayBeFollowed(address: string, pageOrigin: string): boolean {
  if (!URL.canParse(address)) {
    return false;
  }
  const { protocol, origin } = new URL(address);

  return protocol === 'https:' || origin === pageOrigin;
}
