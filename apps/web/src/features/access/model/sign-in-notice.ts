/**
 * What the return from Google says of a sign-in that did not go through
 * (specs/005-authentication/contracts/access-api.md).
 */
export const SIGN_IN_NOTICES = ['refused', 'unavailable', 'expired', 'failed'] as const;

export type SignInNotice = (typeof SIGN_IN_NOTICES)[number];

const PARAMETER = 'signin';

/** The notice an address carries. A value that is not one of the contract says nothing. */
export function signInNoticeIn(href: string): SignInNotice | undefined {
  const value = new URL(href).searchParams.get(PARAMETER);

  return SIGN_IN_NOTICES.find((notice) => notice === value);
}

/** The same address, once its notice is read: a reload must not say it again. */
export function withoutSignInNotice(href: string): string {
  const address = new URL(href);
  address.searchParams.delete(PARAMETER);

  return address.href;
}
