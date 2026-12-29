import type { ServerResponse } from 'node:http';

import { SESSION_LIFETIME_MS, SIGN_IN_ATTEMPT_LIFETIME_MS } from '@pick-a-book/access-domain';

/** The only name that the shared address relays (ADR 0016). */
const NAME = '__session';

/** `s.` for a session, `p.` for a sign-in under way: the prefix says which table to read. */
const VALUE = /^(?<kind>[sp])\.(?<secret>[\w-]{43})$/u;

/** What a device holds: one or the other, since a single cookie is relayed. */
export interface HeldByDevice {
  readonly kind: 'session' | 'sign-in';
  readonly secret: string;
}

const PREFIXES = { session: 's', 'sign-in': 'p' } as const;
const LIFETIMES_MS = {
  session: SESSION_LIFETIME_MS,
  'sign-in': SIGN_IN_ATTEMPT_LIFETIME_MS,
} as const;

/**
 * What the `Cookie` header of a request holds. Anything that is not exactly one well-formed value is
 * nothing, and costs no read of the database.
 */
export function deviceIn(header: string | undefined): HeldByDevice | undefined {
  const values = (header ?? '')
    .split(';')
    .map((pair) => pair.trim())
    .filter((pair) => pair.startsWith(`${NAME}=`))
    .map((pair) => pair.slice(NAME.length + 1));
  const value = values.at(0);
  if (value === undefined || values.length > 1) {
    return undefined;
  }

  const parts = VALUE.exec(value)?.groups;
  const secret = parts?.['secret'];
  return secret === undefined
    ? undefined
    : { kind: parts?.['kind'] === PREFIXES.session ? 'session' : 'sign-in', secret };
}

/**
 * Writes the cookie of the application (specs/005-authentication/research.md §5). A response sets one,
 * the last written: the one that empties it wins over the one a guard renewed.
 */
export class SessionCookie {
  private readonly attributes: string;

  /**
   * `Secure` follows the address of the application: not every browser keeps such a cookie on
   * `http://localhost`.
   */
  constructor(webOrigin: string) {
    this.attributes = `HttpOnly; SameSite=Lax${webOrigin.startsWith('https:') ? '; Secure' : ''}`;
  }

  hold(response: Pick<ServerResponse, 'setHeader'>, held: HeldByDevice): void {
    this.write(response, `${PREFIXES[held.kind]}.${held.secret}`, LIFETIMES_MS[held.kind]);
  }

  forget(response: Pick<ServerResponse, 'setHeader'>): void {
    this.write(response, '', 0);
  }

  private write(
    response: Pick<ServerResponse, 'setHeader'>,
    value: string,
    lifetimeMs: number,
  ): void {
    response.setHeader(
      'Set-Cookie',
      `${NAME}=${value}; Path=/; Max-Age=${lifetimeMs / 1000}; ${this.attributes}`,
    );
  }
}
