import type { AccessFailure } from './access-state';

/** Which devices to sign out. */
export type SignOutScope = 'thisDevice' | 'everyDevice';

/** Where a sign-out stands, on the screen that asks for it. One that went through takes it away. */
export type SignOutState =
  | { readonly status: 'idle' }
  | { readonly status: 'signingOut'; readonly scope: SignOutScope }
  | { readonly status: 'failed'; readonly scope: SignOutScope; readonly failure: AccessFailure };
