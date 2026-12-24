import type { BookDetails, EditionDetails } from '@pick-a-book/bibliography-domain';

/** What the record says of the edition it describes, which may not be the one on the shelf. */
export interface EditionDetailsDto {
  readonly publisher?: string;
  readonly year?: number;
  readonly pages?: number;
  readonly format?: string;
  readonly collection?: { readonly name: string; readonly number?: string };
  readonly price?: { readonly amount: number; readonly currency: 'EUR' | 'FRF' };
  readonly isbn?: string;
}

/** The card of a confirmed book (specs/004-bibliographic-enrichment, contracts/book-card-api.md). */
export interface BookDetailsDto {
  /** False while only a light record is known: the catalogue did not give the full one. */
  readonly isComplete: boolean;
  /** Where the catalogue shows the record. */
  readonly recordUrl: string;
  readonly updatedOn?: string;
  /** A code of the BnF's classification, which the screen words (ADR 0011). */
  readonly genre?: string;
  readonly language?: string;
  readonly originalLanguage?: string;
  readonly originalTitle?: string;
  readonly summary?: { readonly text: string; readonly source?: string };
  readonly edition: EditionDetailsDto;
}

export function toBookDetailsDto(details: BookDetails, isComplete: boolean): BookDetailsDto {
  return { ...details, isComplete, edition: toEditionDto(details.edition) };
}

function toEditionDto({ price, isbn, ...edition }: EditionDetails): EditionDetailsDto {
  return {
    ...edition,
    ...(price === undefined ? {} : { price: { amount: price.amount, currency: price.currency } }),
    ...(isbn === undefined ? {} : { isbn: isbn.value }),
  };
}
