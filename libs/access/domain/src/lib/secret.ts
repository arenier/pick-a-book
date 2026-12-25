import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/** 32 bytes in base64url, unpadded. */
const THIRTY_TWO_BYTES = /^[\w-]{43}$/u;

const HIDDEN = '[secret]';

/**
 * A random value nobody can guess: what a device holds to be recognised, or what the return of a
 * sign-in must prove. It is printed as `[secret]`: read `value` to hand it over, on purpose.
 */
export class Secret {
  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  static of(raw: string): Result<Secret, InvalidValue> {
    return THIRTY_TWO_BYTES.test(raw)
      ? ok(new Secret(raw))
      : err(new InvalidValue('Secret: expected 32 bytes in base64url'));
  }

  get value(): string {
    return this.#value;
  }

  equals(other: Secret): boolean {
    return this.#value === other.#value;
  }

  toString(): string {
    return HIDDEN;
  }

  toJSON(): string {
    return HIDDEN;
  }
}
