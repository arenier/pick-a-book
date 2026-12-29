import { describe, expect, it } from 'vitest';

import { afterCheck, contentIn, whenRestored, type AccessState } from './access-state';

const recognised = { status: 'recognised' } as const;
const unknown = { status: 'unknown' } as const;
const offline = { status: 'error', failure: 'offline' } as const;

const checking = (known: boolean): AccessState => ({ status: 'checking', known });

describe('afterCheck', () => {
  it('opens to a device that is recognised', () => {
    expect(afterCheck(checking(false), recognised)).toStrictEqual({ status: 'open' });
  });

  it('closes to a device that is not', () => {
    expect(afterCheck(checking(true), unknown)).toStrictEqual({ status: 'closed' });
  });

  it('closes with what the sign-in that failed has to say', () => {
    expect(afterCheck(checking(false), unknown, 'refused')).toStrictEqual({
      status: 'closed',
      notice: 'refused',
    });
  });

  it.each([true, false])('keeps whether the device is known (%s) when nothing answers', (known) => {
    expect(afterCheck(checking(known), offline)).toStrictEqual({
      status: 'unreachable',
      known,
      failure: 'offline',
    });
  });

  // The API stays the judge of each request: a network that drops takes nothing off the screen.
  it('leaves an open access open when a new check gets no answer', () => {
    expect(afterCheck({ status: 'open' }, offline)).toStrictEqual({ status: 'open' });
  });

  // FR-016: what a restored page shows stays hidden until its access is confirmed.
  it('shows nothing of a restored page whose access cannot be confirmed', () => {
    const after = afterCheck({ status: 'confirming' }, offline);

    expect(after).toStrictEqual({ status: 'unreachable', known: false, failure: 'offline' });
    expect(contentIn(after)).toBe('absent');
  });
});

describe('whenRestored', () => {
  it.each<AccessState>([{ status: 'open' }, checking(true)])(
    'keeps what was on screen, hidden, from $status',
    (before) => {
      expect(whenRestored(before)).toStrictEqual({ status: 'confirming' });
      expect(contentIn(whenRestored(before))).toBe('hidden');
    },
  );

  it.each<AccessState>([{ status: 'closed', notice: 'refused' }, checking(false)])(
    'asks from the start when nothing was, from $status',
    (before) => {
      expect(whenRestored(before)).toStrictEqual({ status: 'checking', known: false });
    },
  );
});

describe('contentIn', () => {
  it.each<[string, AccessState]>([
    ['the access is open', { status: 'open' }],
    ['a known device is being checked', checking(true)],
    ['a known device has no network', { status: 'unreachable', known: true, failure: 'offline' }],
  ])('shows the content when %s', (_when, state) => {
    expect(contentIn(state)).toBe('shown');
  });

  it.each<[string, AccessState]>([
    ['the access is closed', { status: 'closed' }],
    ['another device is being checked', checking(false)],
    ['another has no network', { status: 'unreachable', known: false, failure: 'offline' }],
  ])('has none when %s', (_when, state) => {
    expect(contentIn(state)).toBe('absent');
  });
});
