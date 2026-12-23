import { Logger } from '@nestjs/common';
import { InvalidValue } from '@pick-a-book/bibliography-domain';
import { err } from '@pick-a-book/shared-result';
import { describe, expect, it, vi } from 'vitest';

import { errorBodyOf } from '../http/testing/error-body';
import { RecordingBibliography } from './testing/reconciliation-doubles';
import { aRunningReconciliation } from './testing/running-reconciliation';

/**
 * What the reconciliation routes let out, over real HTTP, for answers of bibliography its real use
 * cases never give (contracts/reconciliation-api.md §1, §2).
 */

const LA_PESTE = {
  recordId: 'ark:/12148/cb00000000x',
  title: 'La peste',
  authors: ['Albert Camus'],
};

/** An answer with, at each level, a field the contract does not name. */
const leaky = {
  books: [
    {
      position: 0,
      read: { title: 'La Pest', confidence: 0.9 },
      status: 'ambiguous' as const,
      candidates: [{ ...LA_PESTE, score: 0.91 }],
      score: 0.91,
    },
    {
      position: 1,
      read: { title: 'La Peste', author: 'Albert Camus' },
      status: 'confirmed' as const,
      confirmedBy: 'automatic' as const,
      titleOnly: false,
      reference: { ...LA_PESTE, score: 1 },
      step: 'title_and_author',
    },
    { position: 2, read: { title: 'X' }, status: 'not_verified' as const, cause: 'timeout' },
  ],
  catalog: 'bnf',
};

// controllers.md: a field the use case adds one day does not reach the client unannounced.
describe('the reconciliation routes, for an answer that says more than the contract', () => {
  const api = aRunningReconciliation({ bibliography: new RecordingBibliography(leaky) });

  it.each(['reconcile', 'read'] as const)(
    '%s: answers only the fields the contract names',
    async (route) => {
      const id = await api.upload();
      await api.scan(id);

      const response = await api[route](id);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toStrictEqual({
        books: [
          { position: 0, read: { title: 'La Pest' }, status: 'ambiguous', candidates: [LA_PESTE] },
          {
            position: 1,
            read: { title: 'La Peste', author: 'Albert Camus' },
            status: 'confirmed',
            confirmedBy: 'automatic',
            titleOnly: false,
            reference: LA_PESTE,
          },
          { position: 2, read: { title: 'X' }, status: 'not_verified' },
        ],
      });
    },
  );
});

describe('the reconciliation routes, for books bibliography refuses', () => {
  const refusal = new InvalidValue('ReadBook: the title read cannot be empty');
  const api = aRunningReconciliation({ bibliography: { execute: async () => err(refusal) } });

  it('answers a generic 500, and logs the reason', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    const id = await api.upload();
    await api.scan(id);

    const response = await api.reconcile(id);

    expect(response.status).toBe(500);
    expect(JSON.stringify(await errorBodyOf(response))).not.toContain(refusal.message);
    expect(logged).toHaveBeenCalledWith(refusal.message, refusal.stack);
    logged.mockRestore();
  });
});
