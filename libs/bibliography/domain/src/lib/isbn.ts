import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/** The number of an edition, as printed: ten digits before 2007, thirteen since. */
export class Isbn {
  private constructor(readonly value: string) {}

  /** Hyphens and spaces are left out; the check digit must be right. */
  static of(raw: string): Result<Isbn, InvalidValue> {
    const digits = raw.replaceAll(/[\s-]/gu, '').toUpperCase();
    const isValid =
      (/^\d{9}[\dX]$/u.test(digits) && checkDigitOf10(digits) === digits.at(-1)) ||
      (/^\d{13}$/u.test(digits) && checkDigitOf13(digits) === digits.at(-1));

    return isValid ? ok(new Isbn(digits)) : err(new InvalidValue(`Isbn: not an ISBN (${raw})`));
  }

  /** Whether both name the same edition, however many digits each is written with. */
  equals(other: Isbn): boolean {
    return this.withThirteenDigits() === other.withThirteenDigits();
  }

  toString(): string {
    return this.value;
  }

  private withThirteenDigits(): string {
    if (this.value.length === 13) {
      return this.value;
    }
    const body = `978${this.value.slice(0, 9)}`;
    return `${body}${checkDigitOf13(body)}`;
  }
}

function checkDigitOf10(digits: string): string {
  const remainder = (11 - (weighted(digits.slice(0, 9), (index) => 10 - index) % 11)) % 11;
  return remainder === 10 ? 'X' : String(remainder);
}

function checkDigitOf13(digits: string): string {
  return String(
    (10 - (weighted(digits.slice(0, 12), (index) => (index % 2 === 0 ? 1 : 3)) % 10)) % 10,
  );
}

function weighted(digits: string, weightAt: (index: number) => number): number {
  return digits.split('').reduce((sum, digit, index) => sum + Number(digit) * weightAt(index), 0);
}
