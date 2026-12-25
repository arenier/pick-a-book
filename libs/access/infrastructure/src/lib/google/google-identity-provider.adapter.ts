import {
  AccountEmail,
  AccountNotAllowed,
  type Identification,
  type IdentificationFailure,
  IdentityNotProven,
  type IdentityProviderPort,
  IdentityProviderUnavailable,
  type SignInAttempt,
} from '@pick-a-book/access-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';
import * as openid from 'openid-client';
import { z } from 'zod';

/** How long an exchange with Google may take (specs/005-authentication/research.md §2). */
const EXCHANGE_TIMEOUT_SECONDS = 10;

/**
 * Where Google says it is (https://accounts.google.com/.well-known/openid-configuration), written
 * down rather than asked for: an instance that wakes up would pay for the question at each sign-in.
 *
 * It also says there that it names itself in its returns (RFC 9207). Not repeated here, so a return
 * without its name is accepted, and one with another's refused: that control tells several providers
 * apart, and there is one.
 */
const GOOGLE = {
  issuer: 'https://accounts.google.com',
  authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  token_endpoint: 'https://oauth2.googleapis.com/token',
} as const satisfies openid.ServerMetadata;

/** The application as Google knows it. */
export interface GoogleClient {
  readonly clientId: string;
  readonly clientSecret: string;
  /** Where Google brings the browser back, as it is declared there. */
  readonly callbackUrl: string;
}

export interface GoogleIdentityProviderOptions {
  readonly endpoints?: openid.ServerMetadata;
  readonly timeoutSeconds?: number | undefined;
  readonly fetch?: (url: string, init: RequestInit) => Promise<Response>;
}

/** What is read of the proof; the library has checked who made it, for whom, for which sign-in and when. */
const identityClaims = z.object({
  email: z.string(),
  email_verified: z.boolean(),
  /** The Workspace domain the account belongs to. */
  hd: z.string().optional(),
});

/** The failures of the library that say Google did not answer; any other is about what it answered. */
const UNANSWERED: ReadonlySet<string> = new Set([
  'OAUTH_ABORT',
  'OAUTH_PARSE_ERROR',
  'OAUTH_RESPONSE_IS_NOT_CONFORM',
  'OAUTH_RESPONSE_IS_NOT_JSON',
  'OAUTH_TIMEOUT',
]);

/** A failure as OAuth names it. Anything else a provider writes there is not repeated. */
const OAUTH_ERROR_NAMES: ReadonlySet<string> = new Set([
  'access_denied',
  'invalid_client',
  'invalid_grant',
  'invalid_request',
  'invalid_scope',
  'server_error',
  'temporarily_unavailable',
  'unauthorized_client',
  'unsupported_grant_type',
  'unsupported_response_type',
]);

/**
 * Google as the identity provider (ADR 0017): OpenID Connect, authorization code with PKCE. The
 * controls (`state`, `nonce`, issuer, audience, expiry) are those of `openid-client`.
 *
 * The signature of the proof is not checked, and OpenID Connect allows it (Core, 3.1.3.7): the proof
 * comes from Google itself, over TLS, never through the browser.
 */
export class GoogleIdentityProviderAdapter implements IdentityProviderPort {
  private readonly configuration: openid.Configuration;

  constructor(
    private readonly client: GoogleClient,
    options: GoogleIdentityProviderOptions = {},
  ) {
    this.configuration = new openid.Configuration(
      options.endpoints ?? GOOGLE,
      client.clientId,
      client.clientSecret,
    );
    this.configuration.timeout = options.timeoutSeconds ?? EXCHANGE_TIMEOUT_SECONDS;
    if (options.fetch !== undefined) {
      this.configuration[openid.customFetch] = options.fetch;
    }
  }

  async authorizationUrl(attempt: SignInAttempt): Promise<string> {
    const url = openid.buildAuthorizationUrl(this.configuration, {
      redirect_uri: this.client.callbackUrl,
      scope: 'openid email',
      // Google would otherwise sign the same account in again after a refusal, without asking.
      prompt: 'select_account',
      state: attempt.state.value,
      nonce: attempt.nonce.value,
      code_challenge: await openid.calculatePKCECodeChallenge(attempt.codeVerifier.value),
      code_challenge_method: 'S256',
    });
    return url.href;
  }

  async identify(
    query: string,
    attempt: SignInAttempt,
  ): Promise<Result<Identification, IdentificationFailure>> {
    try {
      const tokens = await openid.authorizationCodeGrant(
        this.configuration,
        new URL(`${this.client.callbackUrl}?${query}`),
        {
          expectedState: attempt.state.value,
          expectedNonce: attempt.nonce.value,
          pkceCodeVerifier: attempt.codeVerifier.value,
        },
      );
      return accountOf(tokens.claims());
    } catch (error) {
      return failureOf(error);
    }
  }
}

/** The account of a proof, when Google is an authority on its address (research.md §2). */
function accountOf(proof: unknown): Result<Identification, IdentificationFailure> {
  const claims = identityClaims.safeParse(proof);
  if (!claims.success) {
    return err(new IdentityNotProven('claims'));
  }

  const { email, email_verified: isVerified, hd: workspace = '' } = claims.data;
  const account = AccountEmail.of(email);
  if (!account.ok) {
    return err(new IdentityNotProven('address'));
  }
  const isGooglesOwn = account.value.value.endsWith('@gmail.com') || workspace !== '';
  return isVerified && isGooglesOwn
    ? ok({ kind: 'identified', account: account.value })
    : err(new AccountNotAllowed());
}

/**
 * What a failure of the library means here. Only its code goes on: its message, its cause and its
 * body hold the exchange — a code, a token, the address of an account.
 */
function failureOf(error: unknown): Result<Identification, IdentificationFailure> {
  if (error instanceof openid.AuthorizationResponseError) {
    return error.error === 'access_denied'
      ? ok({ kind: 'given-up' })
      : err(new IdentityProviderUnavailable(nameOf(error.error)));
  }
  if (error instanceof openid.ResponseBodyError) {
    const name = nameOf(error.error);
    return err(
      name === 'invalid_grant'
        ? new IdentityNotProven(name)
        : new IdentityProviderUnavailable(name),
    );
  }
  if (error instanceof openid.WWWAuthenticateChallengeError) {
    return err(new IdentityProviderUnavailable(error.code));
  }
  if (error instanceof openid.ClientError) {
    const { code = 'unnamed' } = error;
    return err(
      UNANSWERED.has(code) ? new IdentityProviderUnavailable(code) : new IdentityNotProven(code),
    );
  }
  if (isBrokenConnection(error)) {
    return err(new IdentityProviderUnavailable('network'));
  }
  throw error;
}

function nameOf(oauthError: string): string {
  return OAUTH_ERROR_NAMES.has(oauthError) ? oauthError : 'unnamed';
}

/** `fetch` says it with a bare `TypeError`; those of a misused library carry a code. */
function isBrokenConnection(error: unknown): boolean {
  return error instanceof TypeError && !('code' in error);
}
