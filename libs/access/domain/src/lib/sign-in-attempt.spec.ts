import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { Fingerprint } from './fingerprint.js';
import { ReturnAddress } from './return-address.js';
import { Secret } from './secret.js';
import { creationThatExpiresAt, SignInAttempt } from './sign-in-attempt.js';

const secret = unwrap(Secret.of('Zm9yLXRoZS1zcGVjLW9ubHktbm90LWEtc2VjcmV0LTE'));
const started = new Date('2026-01-01T08:00:00.000Z');

const anAttempt = () =>
  SignInAttempt.of({
    id: unwrap(Fingerprint.of('a'.repeat(64))),
    state: secret,
    nonce: secret,
    codeVerifier: secret,
    returnAddress: ReturnAddress.of('#/historique'),
    createdAt: started,
  });

describe('SignInAttempt', () => {
  it.each([
    ['a millisecond before ten minutes', '2026-01-01T08:09:59.999Z', false],
    ['ten minutes after it started', '2026-01-01T08:10:00.000Z', true],
  ])('%s, says whether it expired', (_case, now, expected) => {
    expect(anAttempt().isExpiredAt(new Date(now))).toBe(expected);
  });
});

describe('creationThatExpiresAt', () => {
  it('names the latest creation that is expired', () => {
    expect(creationThatExpiresAt(new Date('2026-01-01T08:10:00.000Z'))).toStrictEqual(started);
  });
});
