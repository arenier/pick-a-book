import type { NodeEnvironment } from './environment';

/** The port of `yarn web`: the frontend a fresh checkout talks to. */
const DEFAULT_WEB_ORIGIN = 'http://localhost:4200';

/**
 * The address of the application: required in production, `yarn web` otherwise, so that the stack
 * starts with no configuration. In production there is no sensible default: only the deployment knows
 * it. A wrong value is added to `problems`.
 */
export function readWebOrigin(
  configured: string | undefined,
  nodeEnv: NodeEnvironment,
  problems: string[],
): string {
  if (configured === undefined && nodeEnv === 'production') {
    problems.push('WEB_ORIGIN is required in production and is not set');
  }

  const webOrigin = configured ?? DEFAULT_WEB_ORIGIN;
  if (!isHttpOrigin(webOrigin)) {
    problems.push(
      `WEB_ORIGIN is "${webOrigin}" — expected an http:// or https:// origin, in lower case, with no path`,
    );
  }

  // ADR 0017: the cookie of a session is `Secure`, and is not on an address in http.
  if (nodeEnv === 'production' && webOrigin.startsWith('http://')) {
    problems.push(`WEB_ORIGIN must be an https:// origin in production — it is "${webOrigin}"`);
  }

  return webOrigin;
}

/**
 * The value is compared with the `Origin` a browser sends, byte for byte: with a slash at its end or
 * a capital in its host, it would never match, and every request that changes something would be
 * refused.
 */
function isHttpOrigin(value: string): boolean {
  const parsed = URL.parse(value);

  return (
    parsed !== null &&
    (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
    parsed.origin === value
  );
}
