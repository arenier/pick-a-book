import { within } from './within';

const DATABASE = 'pick-a-book';
const STORE = 'kept-photo';
const KEY = 'photo';

/** How long the storage is waited for: a photo weighs up to 20 MB, and some browsers never answer. */
const STORAGE_TIMEOUT_MS = 10_000;

export interface PhotoStoreOptions {
  /** The storage of the browser; a browser that refuses it throws here. */
  readonly storage?: () => IDBFactory;
  /** Gives the signal that ends a wait of `ms`; injected by the specs, the browser's otherwise. */
  readonly timeout?: (ms: number) => AbortSignal;
}

/** The one place of the browser's storage where a photo is put. A refusal rejects. */
export interface PhotoStore {
  readonly write: (record: unknown) => Promise<void>;
  readonly read: () => Promise<unknown>;
  readonly erase: () => Promise<void>;
}

export function photoStoreIn({
  storage = () => window.indexedDB,
  timeout = (ms) => AbortSignal.timeout(ms),
}: PhotoStoreOptions): PhotoStore {
  const run = async <T>(act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const signal = timeout(STORAGE_TIMEOUT_MS);
    const database = await within(signal, opened(storage()));
    try {
      return await within(signal, ended(database, act));
    } finally {
      database.close();
    }
  };

  return {
    write: async (record) => {
      await run((store) => store.put(record, KEY));
    },
    read: async () => run<unknown>((store) => store.get(KEY)),
    erase: async () => {
      await run((store) => store.delete(KEY));
    },
  };
}

async function opened(storage: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const opening = storage.open(DATABASE, 1);
    opening.addEventListener('upgradeneeded', () => {
      opening.result.createObjectStore(STORE);
    });
    opening.addEventListener('success', () => {
      resolve(opening.result);
    });
    opening.addEventListener('error', () => {
      reject(new Error('The storage of the browser did not open'));
    });
  });
}

/** The result of one request, once its transaction is over: before that, nothing is written. */
async function ended<T>(
  database: IDBDatabase,
  act: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, 'readwrite');
    const request = act(transaction.objectStore(STORE));
    transaction.addEventListener('complete', () => {
      resolve(request.result);
    });
    transaction.addEventListener('abort', () => {
      reject(new Error('The storage of the browser gave the photo up'));
    });
  });
}
