import type { Result } from '@pick-a-book/shared-result';

/** The kind of a result's error, or `ok`: one value to assert on, with no condition in the test. */
export function kindOf(result: Result<unknown, { readonly kind: string }>): string {
  return result.ok ? 'ok' : result.error.kind;
}

/** The message of a result's error, or nothing: what a spec proves a value is not in. */
export function messageOf(result: Result<unknown, Error>): string {
  return result.ok ? '' : result.error.message;
}
