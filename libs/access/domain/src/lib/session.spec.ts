import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { Fingerprint } from './fingerprint.js';
import { lastUseThatExpiresAt, Session } from './session.js';

const id = unwrap(Fingerprint.of('a'.repeat(64)));
const account = unwrap(Fingerprint.of('b'.repeat(64)));
const opened = new Date('2026-01-01T08:00:00.000Z');

const aSession = () => Session.open({ id, account, now: opened });

describe('Session', () => {
  it('is used for the first time when it opens', () => {
    expect(aSession()).toStrictEqual(
      Session.restore({ id, account, createdAt: opened, lastUsedAt: opened }),
    );
  });

  it.each([
    ['a millisecond before 180 days', '2026-06-30T07:59:59.999Z', false],
    ['180 days after its last use', '2026-06-30T08:00:00.000Z', true],
  ])('%s, says whether it expired', (_case, now, expected) => {
    expect(aSession().isExpiredAt(new Date(now))).toBe(expected);
  });

  // 180 days without use, not 180 days of life: whoever uses the application never signs in again.
  it('counts from its last use, not from its opening', () => {
    const used = Session.restore({
      id,
      account,
      createdAt: opened,
      lastUsedAt: new Date('2026-06-01T08:00:00.000Z'),
    });

    expect(used.isExpiredAt(new Date('2026-07-01T08:00:00.000Z'))).toBe(false);
  });

  it.each([
    ['a millisecond before a day', '2026-01-02T07:59:59.999Z', false],
    ['a day after its last use', '2026-01-02T08:00:00.000Z', true],
  ])('%s, says whether it is to be renewed', (_case, now, expected) => {
    expect(aSession().isToBeRenewedAt(new Date(now))).toBe(expected);
  });
});

describe('lastUseThatExpiresAt', () => {
  // What a storage deletes and what the domain refuses are one rule, not two.
  it('names the latest last use that is expired', () => {
    const now = new Date('2026-06-30T08:00:00.000Z');

    expect(lastUseThatExpiresAt(now)).toStrictEqual(opened);
  });
});
