import { describe, expect, it } from 'vitest';

import { rescanShelfScan } from './history-api';

const anId = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

/** What the shared address answers past sixty seconds: its own page, not an answer of the API. */
const cutAt = (status: number) => () => new Response('<html>Error</html>', { status });

const detail = (body: object) => () =>
  Response.json({
    id: anId,
    createdAt: '2026-12-25T10:00:00.000Z',
    hasThumbnail: false,
    ...body,
  });
// The upload failed once already: its outcome says nothing of the analysis that runs.
const running = detail({ outcome: 'failed', analysing: true });
const failed = detail({ outcome: 'failed', analysing: false });
const completed = detail({
  outcome: 'completed',
  analysing: false,
  books: [{ title: 'Les Choses', confidence: 0.71 }],
});

/**
 * An API whose answer to the analysis is `scan`, and whose detail is then each of `details` in turn,
 * the last one for good. The two minutes run out after `patience` pauses.
 */
async function rescannedBy(
  scan: () => Response,
  details: readonly (() => Response)[] = [],
  patience = 10,
) {
  const requests: string[] = [];
  const pauses: number[] = [];
  const waits: number[] = [];
  const deadline = new AbortController();
  let reads = 0;

  const answer = await rescanShelfScan(anId, {
    fetch: async (url, init) => {
      const request = `${init?.method ?? 'GET'} ${url instanceof Request ? url.url : url.toString()}`;
      requests.push(request);
      if (request.startsWith('POST')) {
        return scan();
      }
      reads += 1;
      return (details.at(reads - 1) ?? details.at(-1) ?? running)();
    },
    // Only the wait for the analysis runs out; a read has its own.
    timeout: (ms) => {
      waits.push(ms);
      return ms === 120_000 ? deadline.signal : new AbortController().signal;
    },
    pause: async (ms) => {
      pauses.push(ms);
      if (pauses.length === patience) {
        deadline.abort();
      }
    },
  });

  return { answer, pauses, requests, waits };
}

// specs/005-authentication, FR-018: the address cuts an answer at sixty seconds, the analysis goes on.
describe('rescanShelfScan, when the answer of the analysis is lost', () => {
  it.each([502, 503, 504])('waits for its end, and answers the books (%i)', async (status) => {
    const { answer, pauses } = await rescannedBy(cutAt(status), [running, running, completed]);

    expect(answer).toStrictEqual({
      status: 'completed',
      books: [{ author: undefined, title: 'Les Choses', confidence: 0.71 }],
    });
    expect(pauses).toStrictEqual([3000, 3000]);
  });

  // A second analysis would be paid for.
  it('asks for one analysis, and only reads after that', async () => {
    const { requests } = await rescannedBy(cutAt(504), [running, completed]);

    expect(requests).toStrictEqual([
      `POST /api/shelf-photos/${anId}/scan`,
      `GET /api/shelf-photos/${anId}`,
      `GET /api/shelf-photos/${anId}`,
    ]);
  });

  // FR-004 of specs/001-photo-upload: two minutes in all, not two more once the answer is lost.
  it('waits for the analysis two minutes in all, and for each read ten seconds', async () => {
    const { waits } = await rescannedBy(cutAt(504), [running, completed]);

    expect(waits).toStrictEqual([120_000, 10_000, 10_000]);
  });
});

// Whatever the reads say, the wait has an exit (`loading-states.md`).
describe('rescanShelfScan, when the lost analysis does not end well', () => {
  it('blames the recognition service once the analysis has failed again', async () => {
    const { answer } = await rescannedBy(cutAt(504), [running, failed]);

    expect(answer).toStrictEqual({ status: 'error', failure: 'upstream' });
  });

  it('says the analysis is overdue when it still runs after two minutes', async () => {
    const { answer } = await rescannedBy(cutAt(504), [running], 4);

    expect(answer).toStrictEqual({ status: 'error', failure: 'overdue' });
  });

  it.each([
    ['a cut', cutAt(502)],
    ['an answer off the contract', detail({ outcome: 'failed' })],
  ])('keeps reading after %s', async (_name, stumble) => {
    const { answer } = await rescannedBy(cutAt(504), [stumble, completed]);

    expect(answer.status).toBe('completed');
  });
});

describe('rescanShelfScan, when the API says that the analysis failed', () => {
  it('takes its word, without waiting', async () => {
    const { answer, requests, pauses } = await rescannedBy(() =>
      Response.json({ statusCode: 502, message: 'x' }, { status: 502 }),
    );

    expect(answer).toStrictEqual({ status: 'error', failure: 'upstream' });
    expect(requests).toHaveLength(1);
    expect(pauses).toStrictEqual([]);
  });
});
