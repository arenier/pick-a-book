import type { DeviceMark } from '../../features/access/model/device-marks';

/** A mark of the device in memory, set or not. */
export function aMark(initially: 'set' | 'absent'): DeviceMark {
  let isSet = initially === 'set';

  return {
    isSet: () => isSet,
    set: () => {
      isSet = true;
    },
    clear: () => {
      isSet = false;
    },
  };
}
