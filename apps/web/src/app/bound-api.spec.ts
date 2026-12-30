import { describe, expect, it, vi } from 'vitest';

import { boundApi } from './bound-api';

const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';
const aPhoto = new File([new Uint8Array([0xff])], 'etagere.jpg', { type: 'image/jpeg' });

const ignored = () => {
  // This spec only looks at what is sent.
};

/** The slices ask by a relative address, as a string. */
const addressOf = (input: string | URL | Request) => (typeof input === 'string' ? input : 'other');

/** The API of the slices, and what went through the `fetch` it was given. */
function watched(answer: () => Response = () => Response.json({}, { status: 500 })) {
  const send = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => answer());

  return {
    api: boundApi(async (input, init) => send(addressOf(input), init)),
    asked: () => send.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${url}`),
  };
}

// A function left on the global `fetch` would escape the watch over the access, and say nothing.
describe('boundApi', () => {
  it.each<[string, (api: ReturnType<typeof boundApi>) => Promise<unknown>]>([
    ['POST /api/shelf-photos', async ({ upload }) => upload.submit(aPhoto, ignored)],
    ['GET /api/shelf-photos?limit=20', async ({ history }) => history.list({})],
    [`GET /api/shelf-photos/${anId}`, async ({ history }) => history.load(anId)],
    [`POST /api/shelf-photos/${anId}/reconciliation`, async ({ books }) => books.reconcile(anId)],
    [`GET /api/shelf-photos/${anId}/reconciliation`, async ({ books }) => books.read(anId)],
    [
      `GET /api/shelf-photos/${anId}/books/0/details`,
      async ({ books }) => books.cards.details(anId, 0),
    ],
    [
      `GET /api/shelf-photos/${anId}/books/0/complement`,
      async ({ books }) => books.cards.complement(anId, 0),
    ],
  ])('sends %s through the fetch it is given', async (request, ask) => {
    const elsewhere = vi.spyOn(globalThis, 'fetch');
    const { asked, api } = watched();

    await ask(api);

    expect(asked()).toStrictEqual([request]);
    expect(elsewhere).not.toHaveBeenCalled();
    elsewhere.mockRestore();
  });

  it('sends an analysis run again through it as well', async () => {
    const { asked, api } = watched(() => Response.json({ books: [] }));

    await api.history.rescan(anId);

    expect(asked()).toStrictEqual([`POST /api/shelf-photos/${anId}/scan`]);
  });
});
