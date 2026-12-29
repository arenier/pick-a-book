/**
 * A raw value that does not make a value object. Returned by the factories, never thrown
 * (ADR 0013).
 *
 * Its reason never quotes the value: in this context, that would be the address of an account or
 * what proves a session (specs/005-authentication, FR-010 and FR-012).
 */
export class InvalidValue extends Error {
  readonly kind = 'invalid-value';

  constructor(reason: string) {
    super(reason);
    this.name = 'InvalidValue';
  }
}
