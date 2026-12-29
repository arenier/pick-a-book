import { describe, expect, it, vi } from 'vitest';

import { watchedFetch } from './watched-fetch';

const refusal = (status: number, code: string) =>
  Response.json({ statusCode: status, message: 'in English', code }, { status });

const watching = (response: () => Response) => {
  const onRefused = vi.fn<() => void>();

  return { onRefused, send: watchedFetch(async () => response(), onRefused) };
};

describe('watchedFetch', () => {
  it('tells of a request the API refused for want of a sign-in', async () => {
    const { send, onRefused } = watching(() => refusal(401, 'SIGN_IN_REQUIRED'));

    await send('/api/shelf-photos');

    expect(onRefused).toHaveBeenCalledOnce();
  });

  it('hands the refusal over untouched', async () => {
    const { send } = watching(() => refusal(401, 'SIGN_IN_REQUIRED'));

    const response = await send('/api/shelf-photos');

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toStrictEqual({
      statusCode: 401,
      message: 'in English',
      code: 'SIGN_IN_REQUIRED',
    });
  });

  it.each([
    ['an answer', () => Response.json({ items: [] })],
    ['another refusal', () => refusal(403, 'WRONG_ORIGIN')],
    ['a 401 of something else', () => new Response('<html>', { status: 401 })],
    ['a 401 with another code', () => refusal(401, 'ANOTHER')],
  ])('says nothing of %s', async (_what, response) => {
    const { send, onRefused } = watching(response);

    await send('/api/shelf-photos');

    expect(onRefused).not.toHaveBeenCalled();
  });
});
