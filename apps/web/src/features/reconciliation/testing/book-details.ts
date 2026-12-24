import type { BookDetails } from '../model/book-details';

/** Every field of the contract (contracts/book-card-api.md §1), of a book that does not exist. */
export const FULL_DETAILS = {
  isComplete: true,
  recordUrl: 'https://catalogue.bnf.fr/ark:/12148/cb00000000x',
  updatedOn: '2021-10-11',
  genre: '803',
  language: 'fr',
  originalLanguage: 'en',
  originalTitle: 'An Invented Title',
  summary: { text: 'Un résumé inventé.', source: 'Electre' },
  edition: {
    publisher: 'Éditeur inventé',
    year: 2010,
    pages: 272,
    format: '20 cm',
    collection: { name: 'Collection inventée', number: '12' },
    price: { amount: 14.95, currency: 'EUR' },
    isbn: '9782000000006',
  },
} as const satisfies BookDetails;

/** What a record says of nothing but the title. */
export const BARE_DETAILS = {
  isComplete: true,
  recordUrl: 'https://catalogue.bnf.fr/ark:/12148/cb00000000x',
  edition: {},
} as const satisfies BookDetails;
