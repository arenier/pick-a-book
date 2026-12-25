import { describe, expect, it } from 'vitest';

import { repeat } from '../http/testing/repeat';
import { aRunningApplication } from '../http/testing/running-application';

// On the whole application: the limit is its own, and runs before the guards of the route.
describe('GET /api/sign-in/callback, past the limit of its source', () => {
  const { from } = aRunningApplication();

  it('lands on the front, which says that the sign-in failed', async () => {
    const comeBack = async () => from('203.0.113.9', '/sign-in/callback?code=a&state=b');
    const withinTheLimit = await repeat(300, comeBack);

    const pastIt = await comeBack();

    expect(withinTheLimit.headers.get('location')).toBe('http://localhost:4200/?signin=expired#/');
    expect(pastIt.status).toBe(303);
    expect(pastIt.headers.get('location')).toBe('http://localhost:4200/?signin=failed#/');
    expect(pastIt.headers.get('set-cookie')).toBeNull();
  });
});
