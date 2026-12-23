import { OfflineBibliographicCatalogAdapter } from '@pick-a-book/bibliography-infrastructure';
import { OwnerId, ShelfScanId } from '@pick-a-book/recognition-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { errorBodyOf } from '../http/testing/error-body';
import { aRunningReconciliation } from './testing/running-reconciliation';
import { CatalogHeldUntilAskedTwice } from './testing/catalog-held-until-asked-twice';

/**
 * The reconciliation of an upload over real HTTP (specs/003-bibliographic-reconciliation,
 * contracts/reconciliation-api.md §1, §2), on the real `AppModule`: upload, analysis by the stub
 * scanner, then reconciliation against the stub catalogue.
 */

/** What the stub scanner reads, as the contract hands it back: by position, `read` intact. */
const READ = [
  { position: 0, read: { title: "L'Amant", author: 'Marguerite Duras' } },
  { position: 1, read: { title: 'Les Choses', author: 'Georges Perec' } },
  { position: 2, read: { title: 'La Place', author: 'Annie Ernaux' } },
  { position: 3, read: { title: 'Titre peu lisible', author: 'Auteur peu lisible' } },
];

/** Every book read, all with one status. */
const allRead = (status: string) =>
  READ.map((book) => ({ position: book.position, read: book.read, status }));

/** The books of a reconciliation answer, their status beside their reading. */
async function booksOf(response: Response): Promise<unknown[]> {
  const body: unknown = await response.json();
  if (
    typeof body !== 'object' ||
    body === null ||
    !('books' in body) ||
    !Array.isArray(body.books)
  ) {
    throw new TypeError(`not a reconciliation: ${JSON.stringify(body)}`);
  }
  const books: unknown[] = body.books;
  return books;
}

/**
 * An analysed upload of someone else than the owner the API serves, and its id: it has the books
 * of `READ`, which a route that forgot the owner would reconcile.
 */
async function someoneElsesAnalysedUpload(api: ReturnType<typeof aRunningReconciliation>) {
  const id = await api.upload();
  await api.scan(id);
  const record = api.scans.records.get(id);
  if (record === undefined) {
    throw new Error(`no record for ${id}`);
  }
  const someoneElses = ShelfScanId.generate();
  api.scans.records.set(someoneElses.value, {
    ...record,
    id: someoneElses,
    ownerId: unwrap(OwnerId.of('someone-else')),
  });
  return someoneElses.value;
}

describe('POST /shelf-photos/:id/reconciliation', () => {
  const api = aRunningReconciliation();

  it('answers 200 with one book per detected book, in order, each with its verdict', async () => {
    const id = await api.upload();
    await api.scan(id);

    const response = await api.reconcile(id);

    expect(response.status).toBe(200);
    await expect(booksOf(response)).resolves.toStrictEqual([
      {
        ...READ[0],
        status: 'confirmed',
        confirmedBy: 'automatic',
        titleOnly: false,
        reference: {
          recordId: 'ark:/12148/cbstubamant1',
          title: "L'amant",
          authors: ['Duras, Marguerite'],
        },
      },
      {
        ...READ[1],
        status: 'confirmed',
        confirmedBy: 'automatic',
        titleOnly: false,
        reference: {
          recordId: 'ark:/12148/cbstubchoses',
          title: 'Les choses',
          authors: ['Perec, Georges'],
        },
      },
      {
        ...READ[2],
        status: 'confirmed',
        confirmedBy: 'automatic',
        titleOnly: false,
        reference: {
          recordId: 'ark:/12148/cbstubplace1',
          title: 'La place',
          authors: ['Ernaux, Annie'],
        },
      },
      { ...READ[3], status: 'not_found' },
    ]);
  });
});

// Two screens mounted at once, or a double relaunch (contracts/reconciliation-api.md
// §Correspondance, `book-already-reconciled`).
describe('POST /shelf-photos/:id/reconciliation, twice at once', () => {
  const api = aRunningReconciliation({ catalog: new CatalogHeldUntilAskedTwice() });

  it('answers two simultaneous requests alike, and keeps one attempt per book', async () => {
    const id = await api.upload();
    await api.scan(id);
    const attemptsBefore = api.reconciliations.attempts.length;

    const [first, second] = await Promise.all([api.reconcile(id), api.reconcile(id)]);

    expect([first.status, second.status]).toStrictEqual([200, 200]);
    await expect(booksOf(second)).resolves.toStrictEqual(await booksOf(first));
    expect(api.reconciliations.attempts.length - attemptsBefore).toBe(READ.length);
  });
});

describe('GET /shelf-photos/:id/reconciliation', () => {
  const api = aRunningReconciliation();

  it('answers every book pending before any reconciliation', async () => {
    const id = await api.upload();
    await api.scan(id);

    const response = await api.read(id);

    expect(response.status).toBe(200);
    await expect(booksOf(response)).resolves.toStrictEqual(allRead('pending'));
  });

  it('answers the kept state, without asking the catalogue', async () => {
    const id = await api.upload();
    await api.scan(id);
    const reconciled = await booksOf(await api.reconcile(id));
    const askedBefore = api.catalog.asked.length;

    const response = await api.read(id);

    await expect(booksOf(response)).resolves.toStrictEqual(reconciled);
    expect(api.catalog.asked).toHaveLength(askedBefore);
  });
});

describe('the reconciliation routes, refusing a scan', () => {
  const api = aRunningReconciliation();

  it.each(['reconcile', 'read'] as const)('%s: answers 404 to an unknown id', async (route) => {
    const response = await api[route]('not-a-scan');

    expect(response.status).toBe(404);
  });

  it.each(['reconcile', 'read'] as const)(
    "%s: answers 404 to another owner's upload, and reconciles nothing",
    async (route) => {
      const someoneElses = await someoneElsesAnalysedUpload(api);
      const attemptsBefore = api.reconciliations.attempts.length;

      const response = await api[route](someoneElses);

      expect(response.status).toBe(404);
      expect(api.reconciliations.attempts).toHaveLength(attemptsBefore);
    },
  );
});

describe('the reconciliation routes, for a scan with no books yet', () => {
  const api = aRunningReconciliation();

  it('answers 409 SCAN_NOT_COMPLETED to an upload not analysed yet', async () => {
    const id = await api.upload();

    const response = await api.reconcile(id);

    expect(response.status).toBe(409);
    await expect(errorBodyOf(response)).resolves.toMatchObject({ code: 'SCAN_NOT_COMPLETED' });
  });

  it('answers 409 SCAN_NOT_COMPLETED to an upload whose analysis failed', async () => {
    const id = await api.upload();
    const scanId = unwrap(ShelfScanId.of(id));
    const attempt = unwrap(
      await api.scans.startAttempt(scanId, {
        dailyLimit: 50,
        timeZone: 'Europe/Paris',
        lease: 60_000,
      }),
    );
    await api.scans.markFailed(scanId, attempt);

    const response = await api.read(id);

    expect(response.status).toBe(409);
    await expect(errorBodyOf(response)).resolves.toMatchObject({ code: 'SCAN_NOT_COMPLETED' });
  });
});

// FR-008, SC-004: a catalogue down is no HTTP error.
describe('POST /shelf-photos/:id/reconciliation, with the catalogue down', () => {
  const offline = new OfflineBibliographicCatalogAdapter();
  const api = aRunningReconciliation({ catalog: offline, authorities: offline });

  it('answers 200, every book « non vérifié »', async () => {
    const id = await api.upload();
    await api.scan(id);

    const response = await api.reconcile(id);

    expect(response.status).toBe(200);
    await expect(booksOf(response)).resolves.toStrictEqual(allRead('not_verified'));
  });
});

// FR-025: the daily cap counts the analyses, which a paid model answers; a reconciliation is not one.
describe('POST /shelf-photos/:id/reconciliation, under the daily cap of analyses', () => {
  const api = aRunningReconciliation({}, 2);

  it('leaves the cap to the analyses', async () => {
    const first = await api.upload();
    await api.scan(first);
    await api.reconcile(first);
    await api.reconcile(first);
    const second = await api.upload();

    const response = await api.scan(second);

    expect(response.status).toBe(200);
  });
});
