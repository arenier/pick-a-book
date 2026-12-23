import { describe, expect, it, vi } from 'vitest';

import { readReconciliation, reconcileBooks } from './reconciliation-api';

const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const LA_PESTE = {
  recordId: 'ark:/12148/cb00000000x',
  title: 'La peste',
  authors: ['Albert Camus'],
};

const CONFIRMED = {
  position: 0,
  read: { title: 'La Pest', author: 'Albert Camus' },
  status: 'confirmed',
  reference: LA_PESTE,
  confirmedBy: 'automatic',
  titleOnly: false,
};

const AMBIGUOUS = {
  position: 1,
  read: { title: 'La Chute' },
  status: 'ambiguous',
  candidates: [LA_PESTE],
};

/** A server that answers `response` to any request, and records what it was asked. */
function aServer(response: () => Promise<Response>) {
  const fetch = vi.fn<typeof globalThis.fetch>(response);
  const options = { baseUrl: 'http://api.test', fetch };
  return { fetch, options };
}

/** What a server was asked: each URL, with its method. */
const requestsOf = (fetch: ReturnType<typeof aServer>['fetch']) =>
  fetch.mock.calls.map(([url, init]) => [url, init?.method]);

describe('reconcileBooks', () => {
  it('asks the API to reconcile the books of the scan', async () => {
    const server = aServer(async () => json(200, { books: [] }));

    await reconcileBooks(anId, server.options);

    expect(requestsOf(server.fetch)).toStrictEqual([
      [`http://api.test/shelf-photos/${anId}/reconciliation`, 'POST'],
    ]);
  });

  it('answers the books, each with the fields of its status', async () => {
    const server = aServer(async () =>
      json(200, {
        books: [CONFIRMED, AMBIGUOUS, { position: 2, read: { title: 'X' }, status: 'not_found' }],
      }),
    );

    await expect(reconcileBooks(anId, server.options)).resolves.toStrictEqual({
      status: 'answered',
      books: [CONFIRMED, AMBIGUOUS, { position: 2, read: { title: 'X' }, status: 'not_found' }],
    });
  });

  // FR-018: nothing the contract does not name reaches the screen — a score least of all.
  it('keeps only the fields of the contract', async () => {
    const server = aServer(async () =>
      json(200, {
        books: [{ ...CONFIRMED, score: 0.93, read: { ...CONFIRMED.read, confidence: 0.4 } }],
      }),
    );

    await expect(reconcileBooks(anId, server.options)).resolves.toStrictEqual({
      status: 'answered',
      books: [CONFIRMED],
    });
  });
});

describe('readReconciliation', () => {
  it('reads the kept state of the books of the scan, pending ones included', async () => {
    const pending = { position: 0, read: { title: 'La Pest' }, status: 'pending' };
    const server = aServer(async () => json(200, { books: [pending] }));

    const answer = await readReconciliation(anId, server.options);

    expect(requestsOf(server.fetch)).toStrictEqual([
      [`http://api.test/shelf-photos/${anId}/reconciliation`, 'GET'],
    ]);
    expect(answer).toStrictEqual({ status: 'answered', books: [pending] });
  });
});

// Every failure is a kind, and the books read « non vérifié » whatever it is (FR-008).
describe('the reconciliation API, failing', () => {
  it('answers offline when nothing came back', async () => {
    const server = aServer(async () => {
      throw new TypeError('Failed to fetch');
    });

    await expect(reconcileBooks(anId, server.options)).resolves.toStrictEqual({
      status: 'error',
      failure: 'offline',
    });
  });

  it('answers rate_limited to the limit by source', async () => {
    const server = aServer(async () => json(429, { statusCode: 429, code: 'TOO_MANY_REQUESTS' }));

    await expect(reconcileBooks(anId, server.options)).resolves.toStrictEqual({
      status: 'error',
      failure: 'rate_limited',
    });
  });
});

// Every wait has an exit (`loading-states.md`): a server that holds the request is given up on.
describe('the reconciliation API, facing a server that never answers', () => {
  it.each([
    ['reconcileBooks', reconcileBooks],
    ['readReconciliation', readReconciliation],
  ])('gives up on a server that never answers: %s', async (_name, call) => {
    const silent = vi.fn<typeof globalThis.fetch>(
      async (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation timed out.', 'TimeoutError'));
          });
        }),
    );

    await expect(
      call(anId, {
        baseUrl: 'http://api.test',
        fetch: silent,
        timeout: () => AbortSignal.timeout(1),
      }),
    ).resolves.toStrictEqual({ status: 'error', failure: 'offline' });
  });

  it('gives up on a server that holds the body of its answer back', async () => {
    const stalled = vi.fn<typeof globalThis.fetch>(async (_url, init) => {
      const response = new Response(null, { status: 200 });
      response.json = async () =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation timed out.', 'TimeoutError'));
          });
        });
      return response;
    });

    await expect(
      reconcileBooks(anId, {
        baseUrl: 'http://api.test',
        fetch: stalled,
        timeout: () => AbortSignal.timeout(1),
      }),
    ).resolves.toStrictEqual({ status: 'error', failure: 'offline' });
  });
});

// A body is trusted whole or not at all (`web-ports.md`): one field out of the contract refuses it.
describe('the reconciliation API, refusing what it cannot trust', () => {
  it.each([
    ['a 500', json(500, { statusCode: 500 })],
    ['a 409 SCAN_NOT_COMPLETED', json(409, { statusCode: 409, code: 'SCAN_NOT_COMPLETED' })],
    ['a 429 with no code it knows', json(429, { statusCode: 429 })],
    ['a body that is not JSON', new Response('<html>', { status: 200 })],
    ['a book with no status', json(200, { books: [{ position: 0, read: { title: 'X' } }] })],
    [
      'a confirmed book with no reference',
      json(200, { books: [{ ...CONFIRMED, reference: undefined }] }),
    ],
    [
      'an ambiguous book with no candidate',
      json(200, { books: [{ ...AMBIGUOUS, candidates: [] }] }),
    ],
    [
      'an ambiguous book with six candidates',
      json(200, {
        books: [{ ...AMBIGUOUS, candidates: Array.from({ length: 6 }, () => LA_PESTE) }],
      }),
    ],
    [
      'a book the screen would only show as checking',
      json(200, { books: [{ ...AMBIGUOUS, status: 'checking' }] }),
    ],
  ])('answers unexpected to %s', async (_label, response) => {
    const server = aServer(async () => response);

    await expect(readReconciliation(anId, server.options)).resolves.toStrictEqual({
      status: 'error',
      failure: 'unexpected',
    });
  });
});
