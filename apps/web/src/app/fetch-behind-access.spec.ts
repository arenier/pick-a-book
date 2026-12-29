import { describe, expect, it, vi } from 'vitest';

import type { AccessState } from '../features/access/model/access-state';
import { fetchBehindAccess } from './fetch-behind-access';
import { anAnswerToCome } from './testing/answer-to-come';

const OPEN: AccessState = { status: 'open' };
const CLOSED: AccessState = { status: 'closed' };
const CHECKING: AccessState = { status: 'checking', known: true };
const OFFLINE: AccessState = { status: 'unreachable', known: true, failure: 'offline' };

const URL_ASKED = '/api/shelf-photos';
const POST = { method: 'POST' };
const cut: typeof fetch = async () => {
  throw new TypeError('Failed to fetch');
};
const aServer = (status = 200) => vi.fn<typeof fetch>(async () => Response.json({}, { status }));

/** An access in the state `now`, which settles to `then`. */
function anAccess(now: AccessState, then: AccessState = now) {
  return {
    get: () => now,
    settled: vi.fn<() => Promise<AccessState>>(async () => then),
    recheck: vi.fn<() => Promise<AccessState>>(async () => then),
  };
}

/** A check that never ends. */
const endless = async () => anAnswerToCome<AccessState>().promise;

describe('fetchBehindAccess, for what changes something', () => {
  // A photo sent before that could be refused before it is read, which looks like a cut connection.
  it('sends nothing until the access is settled', async () => {
    const send = aServer();
    const { promise, arrive } = anAnswerToCome<AccessState>();
    const access = { ...anAccess(CHECKING), settled: async () => promise };

    const answered = fetchBehindAccess(send, access)(URL_ASKED, POST);
    expect(send).not.toHaveBeenCalled();
    arrive(OPEN);

    expect((await answered).status).toBe(200);
    expect(send).toHaveBeenCalledOnce();
  });

  it('sends nothing at all if the access turns out closed', async () => {
    const send = aServer();

    await expect(
      fetchBehindAccess(send, anAccess(CHECKING, CLOSED))(URL_ASKED, POST),
    ).rejects.toThrow('The access of this device is closed');
    expect(send).not.toHaveBeenCalled();
  });

  // The API is the judge: it refuses by itself, and a failure is told in its own words.
  it('lets a request go when the access could not be checked', async () => {
    const response = await fetchBehindAccess(aServer(500), anAccess(OFFLINE))(URL_ASKED, POST);

    expect(response.status).toBe(500);
  });
});

// SC-006: a page that opens must not wait for two answers one after the other.
describe('fetchBehindAccess, for what only reads', () => {
  it('asks along with the check, and gives the answer once the access is settled', async () => {
    const send = aServer();
    const { promise, arrive } = anAnswerToCome<AccessState>();
    const access = { ...anAccess(CHECKING), settled: async () => promise };
    const given = vi.fn<() => void>();

    const answered = fetchBehindAccess(send, access)(URL_ASKED);
    void answered.then(given);
    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledOnce();
    });
    expect(given).not.toHaveBeenCalled();
    arrive(OPEN);

    expect((await answered).status).toBe(200);
  });

  // FR-021
  it('gives nothing of what it read if the access turns out closed', async () => {
    await expect(
      fetchBehindAccess(aServer(), anAccess(CHECKING, CLOSED))(URL_ASKED),
    ).rejects.toThrow('The access of this device is closed');
  });

  it('does not even ask once the access is closed', async () => {
    const send = aServer();

    await expect(fetchBehindAccess(send, anAccess(CLOSED))(URL_ASKED)).rejects.toThrow(
      'The access of this device is closed',
    );
    expect(send).not.toHaveBeenCalled();
  });
});

describe('fetchBehindAccess, when nothing answers', () => {
  it('checks the access again before saying so', async () => {
    const access = anAccess(OPEN);

    await expect(fetchBehindAccess(cut, access)(URL_ASKED)).rejects.toThrow('Failed to fetch');

    expect(access.recheck).toHaveBeenCalledOnce();
  });

  it('checks nothing after an answer given up on: it says nothing of the access', async () => {
    const access = anAccess(OPEN);

    await expect(
      fetchBehindAccess(cut, access)(URL_ASKED, { signal: AbortSignal.abort() }),
    ).rejects.toThrow('Failed to fetch');

    expect(access.recheck).not.toHaveBeenCalled();
  });

  // Each slice says how long it waits: a check that drags on must not wait longer in its place.
  it.each([
    ['before the request', aServer(), { ...anAccess(CHECKING), settled: endless }],
    ['after it was cut', cut, { ...anAccess(OPEN), recheck: endless }],
  ])('gives up on a check that never ends, %s', async (_when, send, access) => {
    const signal = AbortSignal.timeout(20);

    await expect(fetchBehindAccess(send, access)(URL_ASKED, { ...POST, signal })).rejects.toThrow(
      'timeout',
    );
  });
});
