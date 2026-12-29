import { act } from '@testing-library/react';
import { vi } from 'vitest';

import { signedInHere } from '../../features/access/model/device-marks';

export type AnswerRequest = (url: string, init?: RequestInit) => Response | Promise<Response>;

/** What the API answers, by method and path without its query. */
export type Answers = Readonly<Record<string, AnswerRequest>>;

export const recognised = () => new Response(null, { status: 204 });

export const signInRequired = () =>
  Response.json({ statusCode: 401, code: 'SIGN_IN_REQUIRED' }, { status: 401 });

export const cutConnection = () => {
  throw new TypeError('Failed to fetch');
};

/** The browser leaves the page, which never hears of it again. */
export const neverBack = async (): Promise<void> =>
  new Promise(() => {
    // Held on purpose.
  });

const notFound = () => Response.json({ statusCode: 404 }, { status: 404 });

/** Gives these answers in turn, then the last one for good. */
export function inTurn(...answers: readonly [AnswerRequest, ...AnswerRequest[]]): AnswerRequest {
  let given = 0;

  return async (url, init) => {
    const answer = answers[Math.min(given, answers.length - 1)] ?? answers[0];
    given += 1;

    return answer(url, init);
  };
}

/**
 * Stands for the API in a spec of the shell, on a device it recognises unless told otherwise. A
 * request it was given no answer for is a 404.
 */
export function stubApi(answers: Answers = {}) {
  const all: Answers = { 'GET /api/session': recognised, ...answers };
  const fetchDouble = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async (url, init) => {
      const request = `${init?.method ?? 'GET'} ${url.replace(/\?.*$/u, '')}`;

      return (all[request] ?? notFound)(url, init);
    },
  );
  vi.stubGlobal('fetch', fetchDouble);

  return fetchDouble;
}

/**
 * A device already signed in, for a spec that looks at something else: `answer` stands for the API
 * past the access, and sees none of its requests.
 */
export function signedInDevice(answer: AnswerRequest = notFound): void {
  signedInHere.set();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
    url === '/api/session' ? recognised() : answer(url, init),
  );
}

/** Opens the page at an address of the application: a query and a fragment. */
export function openPageAt(address: string): void {
  window.history.replaceState(null, '', `/${address}`);
}

/** What the browser does when the user follows a link: the fragment changes, and says so. */
export function navigateTo(hash: string): void {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

/** Leaves the browser as it was, for the next test. */
export function resetBrowser(): void {
  openPageAt('');
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
}
