/** `returnTo` is the address of the application the user was going to. */
export type CompletedSignInDto =
  | {
      readonly kind: 'signed-in';
      /** What the device holds from now on. A secret: it goes nowhere else. */
      readonly sessionId: string;
      readonly returnTo: string;
    }
  | { readonly kind: 'given-up'; readonly returnTo: string };
