/** The port of `yarn web`: the frontend a fresh checkout talks to. */
const DEFAULT_WEB_ORIGIN = 'http://localhost:4200';

/**
 * The origin CORS lets in: required in production, `yarn web` otherwise. A wrong value is added
 * to `problems`.
 */
export function readWebOrigin(
  configured: string | undefined,
  nodeEnv: 'development' | 'test' | 'production',
  problems: string[],
): string {
  if (configured === undefined && nodeEnv === 'production') {
    problems.push('WEB_ORIGIN is required in production and is not set');
  }

  const webOrigin = configured ?? DEFAULT_WEB_ORIGIN;
  if (!isHttpOrigin(webOrigin)) {
    problems.push(`WEB_ORIGIN is "${webOrigin}" — expected an http:// or https:// origin`);
  }

  return webOrigin;
}

function isHttpOrigin(value: string): boolean {
  const parsed = URL.parse(value);

  return parsed !== null && (parsed.protocol === 'http:' || parsed.protocol === 'https:');
}
