import type { Logger } from '@nestjs/common';

/**
 * Logs what nobody modelled, for a filter that answers without a detail of it. The message and the
 * stack go to the logger as it expects an error: `Logger.error(message, stack)` is the contract Nest's
 * own handlers use, and the application logger turns it into an `err` — the request it belongs to
 * (method, path, trace) is attached by the logger itself.
 */
export function logUnexpected(logger: Logger, exception: unknown): void {
  if (exception instanceof Error) {
    const { message, stack } = withoutQueryParameters(exception);
    logger.error(message, stack);
    return;
  }

  logger.error(String(exception));
}

/**
 * The message and the stack of an error, without the parameters Drizzle writes into both when a
 * query fails: they are the values of the row — titles, authors, records (sensitive-data.md). The
 * code of the cause says why it failed; its message may quote a value too.
 *
 * Told by its shape, not its class: this app does not depend on Drizzle, its adapters do.
 */
function withoutQueryParameters(error: Error): { message: string; stack: string | undefined } {
  if (!('query' in error && 'params' in error)) {
    return { message: error.message, stack: error.stack };
  }
  const { cause } = error;
  const code = typeof cause === 'object' && cause !== null && 'code' in cause ? cause.code : 'none';
  const message = `Failed query: ${String(error.query)} (${String(code)})`;
  // A function: a statement holds « $1 », which a replacement string would interpret.
  return { message, stack: error.stack?.replace(error.message, () => message) };
}
