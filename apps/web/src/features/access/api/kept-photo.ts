import { photoStoreIn, type PhotoStoreOptions } from './photo-store';

/** Past this, a photo is no longer given back (specs/005-authentication, FR-022). */
const KEPT_FOR_MS = 3_600_000;

export interface KeptPhotoOptions extends PhotoStoreOptions {
  readonly now?: () => number;
}

/** The photo kept on this device while its user signs in. Nothing here rejects. */
export interface KeptPhoto {
  readonly keep: (photo: File) => Promise<'kept' | 'notKept'>;
  /** The photo, if it is there and still fresh. A stale one is erased (FR-022). */
  readonly read: () => Promise<File | undefined>;
  readonly forget: () => Promise<void>;
}

/**
 * Bytes rather than a `File`, which Safari is less sure to give back whole
 * (specs/005-authentication, research.md §9).
 */
interface PhotoRecord {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly type: string;
  readonly name: string;
  readonly keptAt: number;
}

export function keptPhotoIn({ now = Date.now, ...options }: KeptPhotoOptions = {}): KeptPhoto {
  const store = photoStoreIn(options);
  const isFresh = (record: PhotoRecord) => now() - record.keptAt <= KEPT_FOR_MS;
  const forget = async () => {
    await quietly(store.erase);
  };

  return {
    keep: async (photo) => {
      const kept = await quietly(async () => {
        const bytes = new Uint8Array(await photo.arrayBuffer());
        const record = { bytes, type: photo.type, name: photo.name, keptAt: now() };
        await store.write(record satisfies PhotoRecord);
        return 'kept' as const;
      });

      return kept ?? 'notKept';
    },
    read: async () => {
      const record = await quietly(store.read);
      const photo = isPhotoRecord(record) && isFresh(record) ? fileOf(record) : undefined;
      if (record !== undefined && photo === undefined) {
        await forget();
      }

      return photo;
    },
    forget,
  };
}

const fileOf = ({ bytes, name, type }: PhotoRecord): File => new File([bytes], name, { type });

/** The result of `act`, or `undefined` if it failed: no photo is the only thing to say of it. */
async function quietly<T>(act: () => Promise<T>): Promise<T | undefined> {
  try {
    return await act();
  } catch {
    return undefined;
  }
}

function isPhotoRecord(value: unknown): value is PhotoRecord {
  return (
    typeof value === 'object' &&
    value !== null &&
    'bytes' in value &&
    ArrayBuffer.isView(value.bytes) &&
    'type' in value &&
    typeof value.type === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'keptAt' in value &&
    typeof value.keptAt === 'number'
  );
}
