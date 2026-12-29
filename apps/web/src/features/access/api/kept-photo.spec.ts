import { IDBFactory, IDBOpenDBRequest } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';

import { keptPhotoIn } from './kept-photo';

const HOUR_MS = 3_600_000;
const NOON = Date.UTC(2026, 11, 29, 12);

const aPhoto = (name = 'etagere.jpg') =>
  new File([new Uint8Array([0xff, 0xd8, 0xff, 0x42])], name, { type: 'image/jpeg' });

/** The storage of a browser, and the hour it is there. */
function aBrowser() {
  const storage = new IDBFactory();
  const clock = { now: NOON };

  return {
    storage,
    clock,
    keptPhoto: keptPhotoIn({ storage: () => storage, now: () => clock.now }),
  };
}

/** What a photo is made of; nothing if there is none. */
async function contentOf(photo: File | undefined) {
  return {
    name: photo?.name,
    type: photo?.type,
    bytes: [...new Uint8Array((await photo?.arrayBuffer()) ?? [])],
  };
}

describe('the photo kept while signing in', () => {
  it('comes back as it was', async () => {
    const { keptPhoto } = aBrowser();

    await expect(keptPhoto.keep(aPhoto())).resolves.toBe('kept');

    await expect(contentOf(await keptPhoto.read())).resolves.toStrictEqual({
      name: 'etagere.jpg',
      type: 'image/jpeg',
      bytes: [0xff, 0xd8, 0xff, 0x42],
    });
  });

  it('is there for whoever opens the storage next', async () => {
    const { storage, keptPhoto } = aBrowser();
    await keptPhoto.keep(aPhoto());

    const afterGoogle = keptPhotoIn({ storage: () => storage, now: () => NOON });

    expect((await afterGoogle.read())?.name).toBe('etagere.jpg');
  });

  // A page may be reloaded before its photo is of no more use.
  it('stays there once read', async () => {
    const { keptPhoto } = aBrowser();
    await keptPhoto.keep(aPhoto());
    await keptPhoto.read();

    expect((await keptPhoto.read())?.name).toBe('etagere.jpg');
  });

  it('is replaced by the next', async () => {
    const { keptPhoto } = aBrowser();
    await keptPhoto.keep(aPhoto('first.jpg'));
    await keptPhoto.keep(aPhoto('second.jpg'));

    expect((await keptPhoto.read())?.name).toBe('second.jpg');
  });

  it('is forgotten when asked to', async () => {
    const { keptPhoto } = aBrowser();
    await keptPhoto.keep(aPhoto());

    await keptPhoto.forget();

    await expect(keptPhoto.read()).resolves.toBeUndefined();
  });
});

// FR-022
describe('a photo kept for more than an hour', () => {
  it('is still given within the hour', async () => {
    const { clock, keptPhoto } = aBrowser();
    await keptPhoto.keep(aPhoto());
    clock.now = NOON + HOUR_MS;

    expect((await keptPhoto.read())?.name).toBe('etagere.jpg');
  });

  it('is not given past the hour, and is erased', async () => {
    const { clock, keptPhoto } = aBrowser();
    await keptPhoto.keep(aPhoto());

    clock.now = NOON + HOUR_MS + 1;
    await expect(keptPhoto.read()).resolves.toBeUndefined();

    clock.now = NOON;
    await expect(keptPhoto.read()).resolves.toBeUndefined();
  });
});

describe('a device that kept no photo', () => {
  it('has none to give, and nothing to erase', async () => {
    const { keptPhoto } = aBrowser();

    await expect(keptPhoto.read()).resolves.toBeUndefined();
    await expect(keptPhoto.forget()).resolves.toBeUndefined();
  });
});

describe('a storage that cannot be relied on', () => {
  const refused = keptPhotoIn({
    storage: () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
  });

  it('says the photo is not kept when it is refused', async () => {
    await expect(refused.keep(aPhoto())).resolves.toBe('notKept');
  });

  it('gives no photo, and rejects nothing', async () => {
    await expect(refused.read()).resolves.toBeUndefined();
    await expect(refused.forget()).resolves.toBeUndefined();
  });

  it('is given up on when it never answers', async () => {
    const silent = new IDBFactory();
    silent.open = () => new IDBOpenDBRequest();
    const waits: number[] = [];
    const keptPhoto = keptPhotoIn({
      storage: () => silent,
      timeout: (ms) => {
        waits.push(ms);
        return AbortSignal.timeout(1);
      },
    });

    await expect(keptPhoto.keep(aPhoto())).resolves.toBe('notKept');
    expect(waits).toStrictEqual([10_000]);
  });

  it('gives nothing back of a record that is not a photo', async () => {
    const { storage, keptPhoto } = aBrowser();
    await keptPhoto.keep(aPhoto());
    await overwrite(storage, { name: 'etagere.jpg' });

    await expect(keptPhoto.read()).resolves.toBeUndefined();
  });
});

/** Puts something else where the photo is kept, as another version of the application might. */
async function overwrite(storage: IDBFactory, record: unknown): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const opening = storage.open('pick-a-book');
    opening.addEventListener('success', () => {
      const writing = opening.result.transaction('kept-photo', 'readwrite');
      writing.objectStore('kept-photo').put(record, 'photo');
      writing.addEventListener('complete', () => {
        opening.result.close();
        resolve();
      });
      writing.addEventListener('error', reject);
    });
  });
}
