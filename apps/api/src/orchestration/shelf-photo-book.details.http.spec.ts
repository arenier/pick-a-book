import {
  OfflineBibliographicCatalogAdapter,
  StubBibliographicCatalogAdapter,
} from '@pick-a-book/bibliography-infrastructure';
import { describe, expect, it } from 'vitest';

import { errorBodyOf } from '../http/testing/error-body';
import { aRunningReconciliation } from './testing/running-reconciliation';
import { someoneElsesAnalysedUpload } from './testing/someone-elses-upload';

/**
 * The card of a book over real HTTP (specs/004-bibliographic-enrichment,
 * contracts/book-card-api.md §1), on the real `AppModule` and the stub catalogue: position 0 is
 * confirmed on a full record, 1 on one with neither price nor summary, 2 on a light one, 3 is
 * unknown to the catalogue.
 */

/** An upload analysed and reconciled, and its id. */
async function aReconciledUpload(api: ReturnType<typeof aRunningReconciliation>) {
  const id = await api.upload();
  await api.scan(id);
  await api.reconcile(id);
  return id;
}

describe('GET /shelf-photos/:id/books/:position/details', () => {
  const api = aRunningReconciliation();

  it('answers what the record says, the edition apart', async () => {
    const response = await api.details(await aReconciledUpload(api), 0);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({
      isComplete: true,
      recordUrl: 'https://catalogue.bnf.fr/ark:/12148/cbstubamant1',
      updatedOn: '2021-10-11',
      genre: '803',
      language: 'fr',
      summary: { text: 'Un résumé écrit pour le catalogue de test.', source: 'éditeur' },
      edition: {
        publisher: 'Les Éditions de Minuit',
        year: 1984,
        pages: 142,
        format: '19 cm',
        price: { amount: 49, currency: 'FRF' },
        isbn: '9782707306951',
      },
    });
  });

  it('leaves out what the record does not say', async () => {
    const response = await api.details(await aReconciledUpload(api), 1);

    await expect(response.json()).resolves.toStrictEqual({
      isComplete: true,
      recordUrl: 'https://catalogue.bnf.fr/ark:/12148/cbstubchoses',
      updatedOn: '2021-10-11',
      language: 'fr',
      edition: { publisher: 'Julliard', year: 1965 },
    });
  });

  it('asks the catalogue nothing for a book whose full record is kept', async () => {
    const id = await aReconciledUpload(api);
    const askedBefore = api.catalog.asked.length;

    await api.details(id, 0);

    expect(api.catalog.asked).toHaveLength(askedBefore);
    expect(api.catalog.fullRecordsAsked).toStrictEqual([]);
  });
});

describe('GET /shelf-photos/:id/books/:position/details, refusing', () => {
  const api = aRunningReconciliation();

  it.each(['-1', '1.5', 'first', '1e1'])('answers 400 to the position « %s »', async (position) => {
    const response = await api.details(await aReconciledUpload(api), position);

    expect(response.status).toBe(400);
  });

  it('answers 404 to a position the shelf does not have', async () => {
    const response = await api.details(await aReconciledUpload(api), 4);

    expect(response.status).toBe(404);
  });

  it('answers 404 to an unknown upload', async () => {
    const response = await api.details('not-a-scan', 0);

    expect(response.status).toBe(404);
  });

  it("answers 404 to another owner's upload", async () => {
    const response = await api.details(await someoneElsesAnalysedUpload(api), 0);

    expect(response.status).toBe(404);
  });

  it('answers 409 SCAN_NOT_COMPLETED to an upload not analysed yet', async () => {
    const response = await api.details(await api.upload(), 0);

    expect(response.status).toBe(409);
    await expect(errorBodyOf(response)).resolves.toMatchObject({ code: 'SCAN_NOT_COMPLETED' });
  });

  it('answers 409 BOOK_NOT_CONFIRMED to a book the catalogue does not know', async () => {
    const response = await api.details(await aReconciledUpload(api), 3);

    expect(response.status).toBe(409);
    await expect(errorBodyOf(response)).resolves.toMatchObject({ code: 'BOOK_NOT_CONFIRMED' });
  });
});

/** The stub catalogue while it reconciles, and out of reach when a card asks it a full record. */
class CatalogThatGoesSilent extends StubBibliographicCatalogAdapter {
  private readonly offline = new OfflineBibliographicCatalogAdapter();

  override async findFull(...asked: Parameters<StubBibliographicCatalogAdapter['findFull']>) {
    return this.offline.findFull(...asked);
  }
}

// FR-008: three books in a hundred are confirmed on a light record.
describe('GET /shelf-photos/:id/books/:position/details, on a light record', () => {
  const api = aRunningReconciliation();

  it('completes it once, and answers it whole from then on', async () => {
    const id = await aReconciledUpload(api);

    const first: unknown = await (await api.details(id, 2)).json();
    const second: unknown = await (await api.details(id, 2)).json();

    expect(first).toStrictEqual({
      isComplete: true,
      recordUrl: 'https://catalogue.bnf.fr/ark:/12148/cbstubplace1',
      updatedOn: '2021-10-11',
      genre: '803',
      language: 'fr',
      originalLanguage: 'en',
      originalTitle: 'An Invented Title',
      edition: {
        publisher: 'Gallimard',
        year: 1983,
        pages: 113,
        format: '21 cm',
        collection: { name: 'Collection de test', number: '12' },
        price: { amount: 6.5, currency: 'EUR' },
      },
    });
    expect(second).toStrictEqual(first);
    expect(api.catalog.fullRecordsAsked).toStrictEqual(['ark:/12148/cbstubplace1']);
  });
});

describe('GET /shelf-photos/:id/books/:position/details, with the catalogue out of reach', () => {
  const api = aRunningReconciliation({ catalog: new CatalogThatGoesSilent() });

  it('answers a book whose full record is kept as usual', async () => {
    const response = await api.details(await aReconciledUpload(api), 0);

    await expect(response.json()).resolves.toMatchObject({ isComplete: true });
  });

  it('answers what a light record says, and says it is incomplete', async () => {
    const response = await api.details(await aReconciledUpload(api), 2);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({
      isComplete: false,
      recordUrl: 'https://catalogue.bnf.fr/ark:/12148/cbstubplace1',
      edition: { publisher: 'Gallimard' },
    });
  });
});
