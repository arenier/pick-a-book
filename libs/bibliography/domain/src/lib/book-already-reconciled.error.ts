/** The book already has a definitive status: no attempt is recorded after one (FR-014). */
export class BookAlreadyReconciled extends Error {
  readonly kind = 'book-already-reconciled';

  constructor() {
    super('The book already has a definitive reconciliation');
    this.name = 'BookAlreadyReconciled';
  }
}
