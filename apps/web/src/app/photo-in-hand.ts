import { createDeviceCopy, type DeviceCopyOptions } from './device-copy';
import { createStore, type Store } from './store';

export type PhotoState =
  | { readonly status: 'none' }
  // `onDevice`: it outlives the page, and may be said to be kept.
  | { readonly status: 'held'; readonly photo: File; readonly onDevice: boolean }
  // The page before this one left a photo on the device: it is being read.
  | { readonly status: 'returning' }
  | { readonly status: 'lost' };

/**
 * The photo chosen and not sent yet, which signing in must not lose (FR-009). The page holds it, and
 * the device as well for as long as the access is closed: the user may reload, or come back from
 * Google more than once, before they are let in (specs/005-authentication, research.md §9).
 */
export interface PhotoInHand extends Pick<Store<PhotoState>, 'get' | 'subscribe'> {
  /** Finds the photo the page before left on the device, or erases a stale one. */
  readonly open: () => Promise<void>;
  /** The browser brought the page back whole: another may have taken its photo since. */
  readonly restore: () => void;
  /** The photo still to be sent; none lets go of the one that was, sent or given up. */
  readonly hold: (photo?: File) => void;
  /** Puts it on the device: the access is closed. */
  readonly keep: () => Promise<void>;
  /** The user is let in: from there on, only the page holds it. */
  readonly takeBack: () => Promise<void>;
  /** Forgets it, on the page and on the device. */
  readonly forget: () => Promise<void>;
}

const NONE: PhotoState = { status: 'none' };

export function createPhotoInHand(options?: DeviceCopyOptions): PhotoInHand {
  const copy = createDeviceCopy(options);
  const { get, set, subscribe } = createStore<PhotoState>(
    copy.isAwaited() ? { status: 'returning' } : NONE,
  );

  return {
    get,
    subscribe,
    open: async () => {
      const photo = await copy.find();
      if (get().status === 'returning') {
        set(photo === undefined ? { status: 'lost' } : { status: 'held', photo, onDevice: true });
      }
    },
    restore: () => {
      const inHand = get();
      if (inHand.status === 'held' && copy.isOf(inHand.photo) && !copy.isAwaited()) {
        set(NONE);
      }
    },
    hold: (photo) => {
      set(photo === undefined ? NONE : { status: 'held', photo, onDevice: false });
      // Nobody wants the copy any more: a reload would give it back.
      if (photo === undefined && copy.isAwaited()) {
        void copy.erase();
      }
    },
    keep: async () => {
      const inHand = get();
      if (inHand.status !== 'held' || inHand.onDevice) {
        return;
      }
      if ((await copy.make(inHand.photo)) === 'kept' && get() === inHand) {
        set({ ...inHand, onDevice: true });
      }
    },
    takeBack: async () => {
      const inHand = get();
      if (copy.isAwaited() && inHand.status !== 'returning') {
        set(inHand.status === 'held' ? { ...inHand, onDevice: false } : NONE);
        await copy.erase();
      }
    },
    forget: async () => {
      set(NONE);
      await copy.erase();
    },
  };
}
