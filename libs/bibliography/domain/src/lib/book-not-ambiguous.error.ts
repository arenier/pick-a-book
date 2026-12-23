/** A decision on a book that is not ambiguous — or no longer is, once decided (FR-016). */
export class BookNotAmbiguous extends Error {
  readonly kind = 'book-not-ambiguous';

  constructor() {
    super('The book is not ambiguous');
    this.name = 'BookNotAmbiguous';
  }
}
