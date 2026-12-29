import { afterEach, describe, expect, it } from 'vitest';

import { markIn, photoAwaited, signedInHere } from './device-marks';

describe('a mark of the device', () => {
  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('is absent from a new device', () => {
    expect(signedInHere.isSet()).toBe(false);
  });

  it('stays once set, until it is cleared', () => {
    signedInHere.set();
    expect(signedInHere.isSet()).toBe(true);

    signedInHere.clear();
    expect(signedInHere.isSet()).toBe(false);
  });

  it('does not stand for another', () => {
    signedInHere.set();

    expect(photoAwaited.isSet()).toBe(false);
  });

  // Another tab may be signing in with another photo.
  it('awaits a photo in its own tab only', () => {
    photoAwaited.set();

    expect(window.sessionStorage).toHaveLength(1);
    expect(window.localStorage).toHaveLength(0);
  });

  // A browser that blocks its storage throws as soon as it is reached for.
  it('reads as on a new device where the storage is refused', () => {
    const mark = markIn(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    }, 'refused');

    mark.set();
    mark.clear();

    expect(mark.isSet()).toBe(false);
  });
});
