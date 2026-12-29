import { act, renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { SessionAnswer } from '../features/access/model/access-state';
import { aMark } from './testing/a-mark';
import { anAnswerToCome } from './testing/answer-to-come';
import { useAccess } from './use-access';

const RECOGNISED: SessionAnswer = { status: 'recognised' };
const UNKNOWN: SessionAnswer = { status: 'unknown' };
const OFFLINE: SessionAnswer = { status: 'error', failure: 'offline' };

/** An API that gives these answers in turn, then the last one for good. */
function anApi(...answers: readonly SessionAnswer[]) {
  const left = [...answers];

  return vi.fn<() => Promise<SessionAnswer>>(
    async () => (left.length > 1 ? left.shift() : left[0]) ?? OFFLINE,
  );
}

function aPage(device: 'known' | 'new', check: () => Promise<SessionAnswer>) {
  const mark = aMark(device === 'known' ? 'set' : 'absent');
  const { result } = renderHook(() => useAccess({ check, mark }), { wrapper: StrictMode });

  return { mark, result };
}

/** What the browser does with a page it kept whole, when the user goes back to it. */
function restorePage(): void {
  act(() => {
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
}

describe('useAccess, when the page opens', () => {
  it('trusts a known device while it asks, and once', async () => {
    const check = anApi(RECOGNISED);
    const { result } = aPage('known', check);

    expect(result.current.state).toStrictEqual({ status: 'checking', known: true });
    await waitFor(() => {
      expect(result.current.state).toStrictEqual({ status: 'open' });
    });
    expect(check).toHaveBeenCalledOnce();
  });

  it('waits on another device, then remembers it was let in', async () => {
    const { mark, result } = aPage('new', anApi(RECOGNISED));

    expect(result.current.state).toStrictEqual({ status: 'checking', known: false });
    await waitFor(() => {
      expect(result.current.state).toStrictEqual({ status: 'open' });
    });
    expect(mark.isSet()).toBe(true);
  });

  it('closes on the first refusal, and no longer calls the device known', async () => {
    const { mark, result } = aPage('known', anApi(UNKNOWN));

    await waitFor(() => {
      expect(result.current.state).toStrictEqual({ status: 'closed' });
    });
    expect(mark.isSet()).toBe(false);
  });

  it('says what the sign-in that failed had to say, even after a retry', async () => {
    const check = anApi(OFFLINE, UNKNOWN);
    const { result } = renderHook(() =>
      useAccess({ check, mark: aMark('absent'), notice: 'refused' }),
    );
    await waitFor(() => {
      expect(result.current.state.status).toBe('unreachable');
    });

    await act(async () => result.current.access.retry());

    expect(result.current.state).toStrictEqual({ status: 'closed', notice: 'refused' });
  });
});

describe('useAccess, without a network', () => {
  it('leaves a known device its mark', async () => {
    const { mark, result } = aPage('known', anApi(OFFLINE));

    await waitFor(() => {
      expect(result.current.state).toStrictEqual({
        status: 'unreachable',
        known: true,
        failure: 'offline',
      });
    });
    expect(mark.isSet()).toBe(true);
  });

  it('asks again before the next request', async () => {
    const { result } = aPage('known', anApi(OFFLINE, RECOGNISED));
    await waitFor(() => {
      expect(result.current.state.status).toBe('unreachable');
    });

    const settled = await act(async () => result.current.access.settled());

    expect(settled).toStrictEqual({ status: 'open' });
  });

  it('shows the wait again when the user retries', async () => {
    const { promise, arrive } = anAnswerToCome<SessionAnswer>();
    const check = vi
      .fn<() => Promise<SessionAnswer>>(async () => promise)
      .mockResolvedValueOnce(OFFLINE);
    const { result } = aPage('new', check);
    await waitFor(() => {
      expect(result.current.state.status).toBe('unreachable');
    });

    act(() => {
      void result.current.access.retry();
    });
    expect(result.current.state).toStrictEqual({ status: 'checking', known: false });

    await act(async () => {
      arrive(RECOGNISED);
      await promise;
    });
    expect(result.current.state).toStrictEqual({ status: 'open' });
  });
});

describe('useAccess, once open', () => {
  it('does not ask again before each request', async () => {
    const check = anApi(RECOGNISED);
    const { result } = aPage('known', check);
    await waitFor(() => {
      expect(result.current.state.status).toBe('open');
    });

    await result.current.access.settled();

    expect(check).toHaveBeenCalledOnce();
  });

  it('closes when a check after a cut connection finds the device refused', async () => {
    const { result } = aPage('known', anApi(RECOGNISED, UNKNOWN));
    await waitFor(() => {
      expect(result.current.state.status).toBe('open');
    });

    await act(async () => result.current.access.recheck());

    expect(result.current.state).toStrictEqual({ status: 'closed' });
  });

  it('is not opened again by an answer that was on its way when it closed', async () => {
    const { promise, arrive } = anAnswerToCome<SessionAnswer>();
    const { mark, result } = aPage('known', async () => promise);

    act(() => {
      result.current.access.close('signedOut');
    });
    await act(async () => {
      arrive(RECOGNISED);
      await promise;
    });

    expect(result.current.state).toStrictEqual({ status: 'closed', notice: 'signedOut' });
    expect(mark.isSet()).toBe(false);
  });
});

// A request may still be on its way when the user signs out: an analysis takes half a minute.
describe('useAccess, once closed', () => {
  async function closedWith(notice: 'signedOut' | 'othersStillSignedIn') {
    const check = anApi(RECOGNISED, OFFLINE);
    const { result } = aPage('known', check);
    await waitFor(() => {
      expect(result.current.state.status).toBe('open');
    });
    act(() => {
      result.current.access.close(notice);
    });

    return { check, result };
  }

  it('keeps what it had to say when a late request is refused', async () => {
    const { result } = await closedWith('othersStillSignedIn');

    act(() => {
      result.current.access.close();
    });

    expect(result.current.state).toStrictEqual({
      status: 'closed',
      notice: 'othersStillSignedIn',
    });
  });

  it('asks nothing more when a late request gets no answer', async () => {
    const { check, result } = await closedWith('signedOut');

    await act(async () => result.current.access.recheck());

    expect(result.current.state).toStrictEqual({ status: 'closed', notice: 'signedOut' });
    expect(check).toHaveBeenCalledOnce();
  });
});

// FR-016: a page the browser kept whole comes back without a request.
describe('useAccess, when the browser brings the page back', () => {
  it('hides what was there until the access is confirmed', async () => {
    const { result } = aPage('known', anApi(RECOGNISED));
    await waitFor(() => {
      expect(result.current.state.status).toBe('open');
    });

    restorePage();

    expect(result.current.state).toStrictEqual({ status: 'confirming' });
    await waitFor(() => {
      expect(result.current.state).toStrictEqual({ status: 'open' });
    });
  });

  it('closes if the device was signed out in the meantime', async () => {
    const { result } = aPage('known', anApi(RECOGNISED, UNKNOWN));
    await waitFor(() => {
      expect(result.current.state.status).toBe('open');
    });

    restorePage();

    await waitFor(() => {
      expect(result.current.state).toStrictEqual({ status: 'closed' });
    });
  });

  it('asks nothing more of a page that was loaded', async () => {
    const check = anApi(RECOGNISED);
    const { result } = aPage('known', check);
    await waitFor(() => {
      expect(result.current.state.status).toBe('open');
    });

    act(() => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    });

    expect(result.current.state).toStrictEqual({ status: 'open' });
    expect(check).toHaveBeenCalledOnce();
  });
});
