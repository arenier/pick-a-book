import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

import { describe, expect, it } from 'vitest';

import { deviceIn, SessionCookie } from './session-cookie';

const secret = 'Zm9yLXRoZS1zcGVjLW9ubHktbm90LWEtc2VjcmV0LTE';

describe('deviceIn', () => {
  it.each([
    ['a session', `__session=s.${secret}`, { kind: 'session', secret }],
    ['a sign-in under way', `__session=p.${secret}`, { kind: 'sign-in', secret }],
    [
      'a session among other cookies',
      `a=1; __session=s.${secret}; b=2`,
      { kind: 'session', secret },
    ],
    [
      'a session beside a cookie whose name starts like it',
      `__session2=x; __session=s.${secret}`,
      { kind: 'session', secret },
    ],
  ])('reads %s', (_case, header, device) => {
    expect(deviceIn(header)).toStrictEqual(device);
  });

  // Of two cookies, one may be another's: whoever could add one would choose which counts.
  it.each([
    ['no cookie', undefined],
    ['another cookie', 'a=1'],
    ['a cookie whose name only ends like it', `my__session=s.${secret}`],
    ['two of them', `__session=s.${secret}; __session=s.${secret}`],
    ['a kind it does not know', `__session=x.${secret}`],
    ['a secret alone', `__session=${secret}`],
    ['a secret too long', `__session=s.${secret}A`],
    ['a value in quotes', `__session="s.${secret}"`],
    ['nothing in it', '__session='],
  ])('reads nothing from %s', (_case, header) => {
    expect(deviceIn(header)).toBeUndefined();
  });
});

/** A response nobody sends: what it would tell the browser to keep. */
function aResponse() {
  const response = new ServerResponse(new IncomingMessage(new Socket()));
  return { response, written: () => response.getHeader('set-cookie') };
}

describe('SessionCookie', () => {
  const cookie = new SessionCookie('https://front.example');

  it('holds a session for 180 days, out of reach of the page', () => {
    const { response, written } = aResponse();

    cookie.hold(response, { kind: 'session', secret });

    expect(written()).toBe(
      `__session=s.${secret}; Path=/; Max-Age=15552000; HttpOnly; SameSite=Lax; Secure`,
    );
  });

  it('holds a sign-in under way for the ten minutes it lasts', () => {
    const { response, written } = aResponse();

    cookie.hold(response, { kind: 'sign-in', secret });

    expect(written()).toBe(
      `__session=p.${secret}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax; Secure`,
    );
  });

  it('empties itself, whatever the response was about to set', () => {
    const { response, written } = aResponse();
    cookie.hold(response, { kind: 'session', secret });

    cookie.forget(response);

    expect(written()).toBe('__session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure');
  });

  // Not every browser keeps a `Secure` cookie on http://localhost.
  it('does without Secure on an address in http', () => {
    const { response, written } = aResponse();

    new SessionCookie('http://localhost:4200').forget(response);

    expect(written()).toBe('__session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
  });
});
