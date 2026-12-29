import { act, renderHook, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { keptPhotoIn } from '../features/access/api/kept-photo';
import { aMark } from './testing/a-mark';
import { usePhotoInHand } from './use-photo-in-hand';

const NOON = Date.UTC(2026, 11, 29, 12);
const HOUR_MS = 3_600_000;
const aPhoto = new File([new Uint8Array([0xff, 0xd8])], 'etagere.jpg', { type: 'image/jpeg' });
const theirPhoto = { status: 'held', photo: { name: 'etagere.jpg' }, onDevice: true };

/** One tab of a browser: what it keeps outlives the page. */
function aTab(storage = new IDBFactory(), now = NOON) {
  const kept = keptPhotoIn({ storage: () => storage, now: () => now });
  const awaited = aMark('absent');
  const open = () => renderHook(() => usePhotoInHand({ kept, awaited }), { wrapper: StrictMode });

  return { kept, awaited, open };
}

/** A tab whose page put its photo on the device, the access being closed. */
async function aTabThatKeptItsPhoto() {
  const tab = aTab();
  const { result, unmount } = tab.open();
  act(() => {
    result.current.photo.hold(aPhoto);
  });
  await act(async () => result.current.photo.keep());

  return { ...tab, result, unmount };
}

/** What the browser does with a page it kept whole, when the user goes back to it. */
function restorePage(): void {
  act(() => {
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
}

describe('usePhotoInHand', () => {
  it('has none when the page opens on its own', () => {
    expect(aTab().open().result.current.state).toStrictEqual({ status: 'none' });
  });

  it('holds the photo the user chose, on the page alone', async () => {
    const tab = aTab();
    const { result } = tab.open();

    act(() => {
      result.current.photo.hold(aPhoto);
    });

    expect(result.current.state).toStrictEqual({ status: 'held', photo: aPhoto, onDevice: false });
    await expect(tab.kept.read()).resolves.toBeUndefined();
  });

  it('says the photo is on the device once it is', async () => {
    const { result, kept } = await aTabThatKeptItsPhoto();

    expect(result.current.state).toStrictEqual({ status: 'held', photo: aPhoto, onDevice: true });
    await expect(kept.read()).resolves.toMatchObject({ name: 'etagere.jpg' });
  });

  it('keeps nothing, and awaits nothing, when there is no photo', async () => {
    const tab = aTab();
    const { result } = tab.open();

    await act(async () => result.current.photo.keep());

    expect(tab.awaited.isSet()).toBe(false);
  });

  it('forgets the photo, on the page and on the device', async () => {
    const { result, awaited, kept } = await aTabThatKeptItsPhoto();

    await act(async () => result.current.photo.forget());

    expect(result.current.state).toStrictEqual({ status: 'none' });
    expect(awaited.isSet()).toBe(false);
    await expect(kept.read()).resolves.toBeUndefined();
  });
});

describe('usePhotoInHand, putting the photo on the device', () => {
  it('writes it once, however often it is asked', async () => {
    const tab = aTab();
    const keep = vi.fn<typeof tab.kept.keep>(tab.kept.keep);
    const { result } = renderHook(() =>
      usePhotoInHand({ kept: { ...tab.kept, keep }, awaited: tab.awaited }),
    );
    act(() => {
      result.current.photo.hold(aPhoto);
    });

    await act(async () => {
      await Promise.all([result.current.photo.keep(), result.current.photo.keep()]);
    });

    expect(keep).toHaveBeenCalledExactlyOnceWith(aPhoto);
  });

  // The next page then says it was lost, rather than nothing.
  it('does not claim it is there when the device refuses it, and still awaits it', async () => {
    const tab = aTab();
    const refusing = { ...tab.kept, keep: async () => 'notKept' as const };
    const { result } = renderHook(() => usePhotoInHand({ kept: refusing, awaited: tab.awaited }));
    act(() => {
      result.current.photo.hold(aPhoto);
    });

    await act(async () => result.current.photo.keep());

    expect(result.current.state).toMatchObject({ status: 'held', onDevice: false });
    expect(tab.awaited.isSet()).toBe(true);
  });

  it('erases it once nobody wants it any more', async () => {
    const { result, awaited, kept } = await aTabThatKeptItsPhoto();

    act(() => {
      result.current.photo.hold();
    });

    expect(awaited.isSet()).toBe(false);
    await waitFor(async () => {
      await expect(kept.read()).resolves.toBeUndefined();
    });
  });
});

describe('usePhotoInHand, on the page the user comes back to', () => {
  it('finds the photo again', async () => {
    const tab = await aTabThatKeptItsPhoto();
    tab.unmount();

    const { result } = tab.open();

    expect(result.current.state).toStrictEqual({ status: 'returning' });
    await waitFor(() => {
      expect(result.current.state).toMatchObject(theirPhoto);
    });
  });

  // The user gave up, or their account was refused: they may reload before they try again.
  it('finds it as many times as the page is loaded, until it is taken back', async () => {
    const tab = await aTabThatKeptItsPhoto();
    tab.unmount();
    const refused = tab.open();
    await waitFor(() => {
      expect(refused.result.current.state).toMatchObject(theirPhoto);
    });
    refused.unmount();

    const { result } = tab.open();
    await waitFor(() => {
      expect(result.current.state).toMatchObject(theirPhoto);
    });
    await act(async () => result.current.photo.takeBack());

    expect(result.current.state).toMatchObject({ status: 'held', onDevice: false });
    expect(tab.awaited.isSet()).toBe(false);
    await expect(tab.kept.read()).resolves.toBeUndefined();
  });
});

describe('usePhotoInHand, when there is no photo to find', () => {
  // FR-009, and « Rien ne se perd sans le dire » (PRODUCT.md).
  it('says a photo was lost when the device no longer has it, until the user is told', async () => {
    const tab = aTab();
    tab.awaited.set();
    const { result } = tab.open();
    await waitFor(() => {
      expect(result.current.state).toStrictEqual({ status: 'lost' });
    });
    expect(tab.awaited.isSet()).toBe(true);

    await act(async () => result.current.photo.takeBack());

    expect(result.current.state).toStrictEqual({ status: 'none' });
    expect(tab.awaited.isSet()).toBe(false);
  });

  // FR-022
  it('erases a photo nobody came back for, once it is stale', async () => {
    const storage = new IDBFactory();
    // Reads as if the hour had not passed: what it does not find was erased.
    const anHourBefore = keptPhotoIn({ storage: () => storage, now: () => NOON });
    await anHourBefore.keep(aPhoto);
    const tab = aTab(storage, NOON + HOUR_MS + 1);

    tab.open();

    await waitFor(async () => {
      await expect(anHourBefore.read()).resolves.toBeUndefined();
    });
  });
});

// The page that left for Google may come back whole, by the back button, with its own copy.
describe('usePhotoInHand, on a page the browser brings back', () => {
  it('no longer has a photo that another page took back', async () => {
    const left = await aTabThatKeptItsPhoto();
    const next = left.open();
    await waitFor(() => {
      expect(next.result.current.state).toMatchObject(theirPhoto);
    });
    await act(async () => next.result.current.photo.takeBack());

    restorePage();

    expect(left.result.current.state).toStrictEqual({ status: 'none' });
  });

  it('still has it when nobody did', async () => {
    const { result } = await aTabThatKeptItsPhoto();

    restorePage();

    expect(result.current.state).toMatchObject(theirPhoto);
  });

  it('still has a photo it never put on the device', () => {
    const { result } = aTab().open();
    act(() => {
      result.current.photo.hold(aPhoto);
    });

    restorePage();

    expect(result.current.state).toMatchObject({ status: 'held', onDevice: false });
  });
});
