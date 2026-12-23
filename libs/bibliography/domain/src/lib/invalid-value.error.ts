/**
 * A raw value that does not make a value object: a score outside [0, 1], a scan id that is not a
 * UUID. Returned by the factories of the value objects, never thrown (ADR 0013).
 *
 * One error for all of them: no caller tells one kind of invalid value from another — the reason
 * is for a human.
 */
export class InvalidValue extends Error {
  readonly kind = 'invalid-value';

  constructor(reason: string) {
    super(reason);
    this.name = 'InvalidValue';
  }
}
