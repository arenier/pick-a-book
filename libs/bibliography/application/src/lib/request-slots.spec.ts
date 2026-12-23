import { describe, expect, it } from 'vitest';

import { RequestSlots } from './request-slots.js';

const never = new AbortController().signal;

describe('RequestSlots', () => {
  it('hands a freed slot to the first caller waiting', async () => {
    const slots = new RequestSlots(1);
    const order: string[] = [];
    await slots.acquire(never);
    const waiting = ['first', 'second'].map(async (caller) => {
      await slots.acquire(never);
      order.push(caller);
      slots.release();
    });

    slots.release();
    await Promise.all(waiting);

    expect(order).toStrictEqual(['first', 'second']);
  });

  it('refuses a caller that gives up waiting, and hands it no slot later', async () => {
    const slots = new RequestSlots(1);
    const deadline = new AbortController();
    await slots.acquire(never);
    const givenUp = slots.acquire(deadline.signal);
    const patient = slots.acquire(never);

    deadline.abort();
    slots.release();

    await expect(givenUp).resolves.toBe(false);
    await expect(patient).resolves.toBe(true);
  });

  it('refuses a caller whose deadline has passed, even with a slot free', async () => {
    await expect(new RequestSlots(1).acquire(AbortSignal.abort())).resolves.toBe(false);
  });
});
