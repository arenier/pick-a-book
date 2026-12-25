import { ScriptedBookComplement } from '@pick-a-book/bibliography-application/testing';
import { ComplementUnavailable, type ComplementVolume } from '@pick-a-book/bibliography-domain';
import { err, ok } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { errorBodyOf } from '../http/testing/error-body';
import { aRunningReconciliation } from './testing/running-reconciliation';
import { someoneElsesAnalysedUpload } from './testing/someone-elses-upload';

const SUMMARY =
  'Un résumé inventé, assez long pour dire de quoi parle le livre : une île, ses marées et ceux qui les comptent.';

/**
 * What Google Books brings to a card, over real HTTP (specs/004-bibliographic-enrichment,
 * contracts/book-card-api.md §2), on the stub catalogue: position 0 has a BnF summary, 1 has none,
 * 2 is confirmed on a light record, 3 is unknown to the catalogue.
 */
const VOLUME: ComplementVolume = {
  title: 'Les choses',
  authors: ['Georges Perec'],
  summary: SUMMARY,
  coverUrl: 'https://books.example/cover.jpg',
  link: 'https://books.example/volume',
  language: 'fr',
};

async function aReconciledUpload(api: ReturnType<typeof aRunningReconciliation>) {
  const id = await api.upload();
  await api.scan(id);
  await api.reconcile(id);
  return id;
}

/** What a complement answers: its status, whether it may be kept, and its body. */
const answerOf = async (response: Response) => ({
  status: response.status,
  cache: response.headers.get('cache-control'),
  body: await response.text(),
});
const NOTHING = { status: 204, cache: 'private, no-store', body: '' };

describe('GET /shelf-photos/:id/books/:position/complement', () => {
  const complements = new ScriptedBookComplement(ok([VOLUME]));
  const api = aRunningReconciliation({ complements });

  it('answers the summary, the cover and the link, that nobody may keep', async () => {
    const response = await api.complement(await aReconciledUpload(api), 1);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    await expect(response.json()).resolves.toStrictEqual({
      summary: SUMMARY,
      coverUrl: 'https://books.example/cover.jpg',
      link: 'https://books.example/volume',
      language: 'fr',
    });
  });

  // FR-011: not in the logs either.
  it('logs nothing of what Google Books said', async () => {
    await api.complement(await aReconciledUpload(api), 1);

    expect(api.log.lines.join('\n')).not.toContain('inventé');
  });

  it('answers 204 for a book the BnF sums up, without asking Google Books', async () => {
    const id = await aReconciledUpload(api);
    const askedBefore = complements.asked.length;

    await expect(answerOf(await api.complement(id, 0))).resolves.toStrictEqual(NOTHING);
    expect(complements.asked).toHaveLength(askedBefore);
  });

  it('answers 204 when no volume is the same book', async () => {
    const id = await aReconciledUpload(api);
    await api.details(id, 2);

    await expect(answerOf(await api.complement(id, 2))).resolves.toStrictEqual(NOTHING);
  });
});

describe('GET /shelf-photos/:id/books/:position/complement, without Google Books', () => {
  const unconfigured = aRunningReconciliation();
  const failing = aRunningReconciliation({
    complements: new ScriptedBookComplement(err(new ComplementUnavailable('quota'))),
  });

  it('answers 204 when no key is configured', async () => {
    const id = await aReconciledUpload(unconfigured);

    await expect(answerOf(await unconfigured.complement(id, 1))).resolves.toStrictEqual(NOTHING);
  });

  // The reader sees no difference (FR-015); an operator has to know a key or a quota is at fault.
  it('answers 204 when it fails, and logs why with ids alone', async () => {
    const id = await aReconciledUpload(failing);

    await expect(answerOf(await failing.complement(id, 1))).resolves.toStrictEqual(NOTHING);
    expect(failing.log.lines.filter((line) => line.startsWith('warn'))).toStrictEqual([
      `warn: No complement for book 1 of scan ${id}: quota ShelfPhotoBookController`,
    ]);
  });
});

describe('GET /shelf-photos/:id/books/:position/complement, refusing', () => {
  const api = aRunningReconciliation();

  it('answers 400 to a position that is not one', async () => {
    expect((await api.complement(await aReconciledUpload(api), 'first')).status).toBe(400);
  });

  it('answers 404 to an unknown upload, and to a position off the shelf', async () => {
    const id = await aReconciledUpload(api);

    expect((await api.complement('not-a-scan', 0)).status).toBe(404);
    expect((await api.complement(id, 4)).status).toBe(404);
  });

  it("answers 404 to another owner's upload", async () => {
    expect((await api.complement(await someoneElsesAnalysedUpload(api), 0)).status).toBe(404);
  });

  it('answers 409 to a book that is not confirmed', async () => {
    const response = await api.complement(await aReconciledUpload(api), 3);

    expect(response.status).toBe(409);
    await expect(errorBodyOf(response)).resolves.toMatchObject({ code: 'BOOK_NOT_CONFIRMED' });
  });
});
