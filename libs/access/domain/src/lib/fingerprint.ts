import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/** 32 bytes in hexadecimal: an alphabet and a length no `Secret` has. */
const DIGEST = /^[\da-f]{64}$/u;

/** What is kept of a secret or of an account: enough to recognise it, not to find it again. */
export class Fingerprint {
  private constructor(readonly value: string) {}

  static of(raw: string): Result<Fingerprint, InvalidValue> {
    return DIGEST.test(raw)
      ? ok(new Fingerprint(raw))
      : err(new InvalidValue('Fingerprint: expected 32 bytes in hexadecimal'));
  }

  equals(other: Fingerprint): boolean {
    return this.value === other.value;
  }
}
