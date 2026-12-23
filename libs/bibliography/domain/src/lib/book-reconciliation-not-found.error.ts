/** No reconciliation is known for this book: nothing to decide on. */
export class BookReconciliationNotFound extends Error {
  readonly kind = 'book-reconciliation-not-found';

  constructor() {
    super('No reconciliation is known for this book');
    this.name = 'BookReconciliationNotFound';
  }
}
