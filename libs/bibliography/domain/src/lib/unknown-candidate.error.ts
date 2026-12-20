/** A decision that names a record which is not among the ambiguous book's candidates. */
export class UnknownCandidate extends Error {
  readonly kind = 'unknown-candidate';

  constructor(readonly recordId: string) {
    super(`The record ${recordId} is not a candidate of this book`);
    this.name = 'UnknownCandidate';
  }
}
