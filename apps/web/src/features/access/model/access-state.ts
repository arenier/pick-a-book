import type { SignInNotice } from './sign-in-notice';

/** Why the API could not be asked: each has its own message (FR-008). */
export const ACCESS_FAILURES = ['offline', 'rateLimited', 'failed'] as const;

export type AccessFailure = (typeof ACCESS_FAILURES)[number];

/** What the sign-in screen has to say when it comes up. */
export type AccessNotice =
  | SignInNotice
  | AccessFailure
  | 'signedOut'
  | 'signedOutEverywhere'
  // Signing every device out was refused to a device no longer recognised: the others are still in.
  | 'othersStillSignedIn';

/**
 * What the front knows of the access of this device (specs/005-authentication, data-model.md). The
 * API is the only judge of it: this picks a screen, and protects nothing.
 *
 * `known`: someone signed in on this device before. It proves nothing, and only decides what is
 * shown while the access is not confirmed (FR-021).
 */
export type AccessState =
  | { readonly status: 'checking'; readonly known: boolean }
  // The browser brought a page back as it was, without a request: what it shows stays hidden (FR-016).
  | { readonly status: 'confirming' }
  | { readonly status: 'open' }
  | { readonly status: 'closed'; readonly notice?: AccessNotice }
  | { readonly status: 'unreachable'; readonly known: boolean; readonly failure: AccessFailure };

/** What the API says of the session of this device. */
export type SessionAnswer =
  | { readonly status: 'recognised' }
  | { readonly status: 'unknown' }
  | { readonly status: 'error'; readonly failure: AccessFailure };

/** The access once the API has answered, or has not. `notice`: what to say if it is closed. */
export function afterCheck(
  before: AccessState,
  answer: SessionAnswer,
  notice?: AccessNotice,
): AccessState {
  switch (answer.status) {
    case 'recognised': {
      return { status: 'open' };
    }
    case 'unknown': {
      return notice === undefined ? { status: 'closed' } : { status: 'closed', notice };
    }
    case 'error': {
      return before.status === 'open'
        ? before
        : { status: 'unreachable', known: isKnown(before), failure: answer.failure };
    }
    default: {
      const unhandled: never = answer;

      return unhandled;
    }
  }
}

/** The access of a page the browser brings back as it was left. */
export function whenRestored(before: AccessState): AccessState {
  return contentIn(before) === 'absent'
    ? { status: 'checking', known: false }
    : { status: 'confirming' };
}

/** Whether the screens of the application are there: `hidden` ones keep their state, unseen. */
export function contentIn(state: AccessState): 'shown' | 'hidden' | 'absent' {
  switch (state.status) {
    case 'open': {
      return 'shown';
    }
    case 'confirming': {
      return 'hidden';
    }
    case 'closed': {
      return 'absent';
    }
    case 'checking':
    case 'unreachable': {
      return state.known ? 'shown' : 'absent';
    }
    default: {
      const unhandled: never = state;

      return unhandled;
    }
  }
}

const isKnown = (state: AccessState): boolean =>
  (state.status === 'checking' || state.status === 'unreachable') && state.known;
