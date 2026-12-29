import { readSession } from '../features/access/api/access-api';
import {
  afterCheck,
  whenRestored,
  type AccessNotice,
  type AccessState,
  type SessionAnswer,
} from '../features/access/model/access-state';
import { signedInHere, type DeviceMark } from '../features/access/model/device-marks';
import { createStore, type Store } from './store';

export interface AccessOptions {
  /** Asks whether the device is recognised; injected by the specs, the real API client otherwise. */
  readonly check?: () => Promise<SessionAnswer>;
  readonly mark?: DeviceMark;
  /** What the sign-in the page comes back from has to say, if the access turns out closed. */
  readonly notice?: AccessNotice;
}

/** The access of this device, asked when the page opens and followed from there. */
export interface Access extends Pick<Store<AccessState>, 'get' | 'subscribe'> {
  /** The access once no check is under way: one that could not be made is made again. */
  readonly settled: () => Promise<AccessState>;
  /** Asks the API again, behind what is on screen. A closed access stays so: nothing to learn. */
  readonly recheck: () => Promise<AccessState>;
  /** Asks the API again, in front of the user who wants it. */
  readonly retry: () => Promise<AccessState>;
  /** The browser brought the page back as it was left, without a request. */
  readonly restore: () => Promise<AccessState>;
  readonly enter: () => void;
  /** Without a notice, a refusal: one that comes late takes nothing back from what was said. */
  readonly close: (notice?: AccessNotice) => void;
}

export function createAccess({
  check = async () => readSession(),
  mark = signedInHere,
  notice,
}: AccessOptions = {}): Access {
  const { get, set, subscribe } = createStore(onOpening(mark));
  let openingNotice = notice;
  let asked: Promise<SessionAnswer> | undefined;

  /** An answer still on its way no longer counts: this is more recent. */
  const move = (next: AccessState): void => {
    asked = undefined;
    openingNotice = isSettled(next) ? undefined : openingNotice;
    remember(mark, next);
    set(next);
  };

  const ask = async (): Promise<AccessState> => {
    asked ??= check();
    const mine = asked;
    const answer = await mine;
    if (asked === mine) {
      move(afterCheck(get(), answer, openingNotice));
    }

    return get();
  };

  const askFrom = async (state: AccessState): Promise<AccessState> => {
    move(state);

    return ask();
  };

  return {
    get,
    subscribe,
    recheck: async () => (get().status === 'closed' ? get() : ask()),
    settled: async () => (isSettled(get()) ? get() : ask()),
    retry: async () => askFrom({ status: 'checking', known: false }),
    restore: async () => askFrom(whenRestored(get())),
    enter: () => {
      move({ status: 'open' });
    },
    close: (why) => {
      move(closedFrom(get(), why));
    },
  };
}

const onOpening = (mark: DeviceMark): AccessState => ({ status: 'checking', known: mark.isSet() });

const closedFrom = (before: AccessState, why: AccessNotice | undefined): AccessState => {
  if (why !== undefined) {
    return { status: 'closed', notice: why };
  }

  return before.status === 'closed' ? before : { status: 'closed' };
};

const isSettled = ({ status }: AccessState): boolean => status === 'open' || status === 'closed';

/** The device is known once let in, and a new one again at the first refusal (FR-021). */
function remember(mark: DeviceMark, { status }: AccessState): void {
  if (status === 'open') {
    mark.set();
  }
  if (status === 'closed') {
    mark.clear();
  }
}
