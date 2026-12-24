/** Only a confirmed book has a record to detail: this one is ambiguous, unknown or unverified. */
export class BookNotConfirmed extends Error {
  readonly kind = 'book-not-confirmed';

  constructor() {
    super('The book is not confirmed');
    this.name = 'BookNotConfirmed';
  }
}
