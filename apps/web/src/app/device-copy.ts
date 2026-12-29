import { keptPhotoIn, type KeptPhoto } from '../features/access/api/kept-photo';
import { photoAwaited, type DeviceMark } from '../features/access/model/device-marks';

export interface DeviceCopyOptions {
  readonly kept?: KeptPhoto;
  readonly awaited?: DeviceMark;
}

/** The copy of a photo this tab leaves on the device, for a page of its own to find. */
export interface DeviceCopy {
  /** Whether this tab left one it has not taken back. */
  readonly isAwaited: () => boolean;
  /** Whether the copy this page made, or found, is that of `photo`. */
  readonly isOf: (photo: File) => boolean;
  /** Makes it once per photo, however many times it is asked. */
  readonly make: (photo: File) => Promise<'kept' | 'notKept'>;
  readonly find: () => Promise<File | undefined>;
  readonly erase: () => Promise<void>;
}

export function createDeviceCopy({
  kept = keptPhotoIn(),
  awaited = photoAwaited,
}: DeviceCopyOptions = {}): DeviceCopy {
  let copy: { photo: File; outcome: Promise<'kept' | 'notKept'> } | undefined;
  // One act at a time: a copy erased while it is being written would be there after all.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = async <T>(act: () => Promise<T>): Promise<T> => {
    const mine = last.then(act);
    last = mine;

    return mine;
  };

  return {
    isAwaited: awaited.isSet,
    isOf: (photo) => copy?.photo === photo,
    make: async (photo) => {
      if (copy?.photo !== photo) {
        // Before it is written: should that fail, the loss is said once the user is back.
        awaited.set();
        copy = { photo, outcome: inTurn(async () => kept.keep(photo)) };
      }

      return copy.outcome;
    },
    find: async () => {
      const photo = await inTurn(kept.read);
      if (photo !== undefined) {
        copy = { photo, outcome: Promise.resolve('kept') };
      }

      return photo;
    },
    erase: async () => {
      awaited.clear();
      copy = undefined;
      await inTurn(kept.forget);
    },
  };
}
