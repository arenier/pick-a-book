import type { BookDetails } from './book-details.js';
import type { CatalogRecord } from './catalog-record.js';

export const BOOK_DETAILS_READER_PORT = 'BookDetailsReaderPort';

/**
 * Reads the details of a book in a record already kept, without asking the catalogue. It never
 * fails: what it cannot read is left out. The fields are not stored apart from the record, so a
 * better reading reaches the books of every past upload (specs/004, research.md §2).
 */
export interface BookDetailsReaderPort {
  read(record: CatalogRecord): BookDetails;
}
