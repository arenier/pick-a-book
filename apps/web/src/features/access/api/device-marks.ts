/** Something this browser remembers, that proves nothing and may be missing at any time. */
export interface DeviceMark {
  readonly isSet: () => boolean;
  readonly set: () => void;
  readonly clear: () => void;
}

/**
 * A mark kept in the storage `reach` gives. A browser may refuse its storage (private browsing, a
 * setting), and throws as soon as it is reached for: the mark then reads as on a new device.
 */
export function markIn(reach: () => Storage, key: string): DeviceMark {
  const read = (): string | null => {
    try {
      return reach().getItem(key);
    } catch {
      return null;
    }
  };
  const write = (act: (storage: Storage) => void): void => {
    try {
      act(reach());
    } catch {
      // Refused: the device stays a new one.
    }
  };

  return {
    isSet: () => read() !== null,
    set: () => {
      write((storage) => {
        storage.setItem(key, 'yes');
      });
    },
    clear: () => {
      write((storage) => {
        storage.removeItem(key);
      });
    },
  };
}

/** Someone signed in here before: it only picks the screen shown first (FR-021). */
export const signedInHere = markIn(() => window.localStorage, 'pick-a-book.signed-in');

/** A photo was kept before this tab left for Google: if it is not found, its loss is said. */
export const photoAwaited = markIn(() => window.sessionStorage, 'pick-a-book.photo-awaited');
