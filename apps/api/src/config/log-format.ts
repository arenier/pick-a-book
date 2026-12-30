import type { NodeEnvironment } from './environment';

/** `pretty` for a person reading the terminal, `json` for Cloud Logging. */
export type LogFormat = 'pretty' | 'json';

const LOG_FORMATS: readonly LogFormat[] = ['pretty', 'json'];

/**
 * The format of the logs: `pretty` in development, `json` elsewhere, unless `LOG_FORMAT` says
 * otherwise. Separate from `NODE_ENV` because `pino-pretty` is a dev dependency, which the API image
 * leaves out: a container run in development has to write JSON. A wrong value is added to
 * `problems`.
 */
export function readLogFormat(
  configured: string | undefined,
  nodeEnv: NodeEnvironment,
  problems: string[],
): LogFormat {
  const fallback = nodeEnv === 'development' ? 'pretty' : 'json';
  if (configured === undefined) {
    return fallback;
  }
  if (isLogFormat(configured)) {
    return configured;
  }

  problems.push(`LOG_FORMAT is "${configured}" — expected one of ${LOG_FORMATS.join(', ')}`);
  return fallback;
}

function isLogFormat(value: string): value is LogFormat {
  return LOG_FORMATS.some((candidate) => candidate === value);
}
