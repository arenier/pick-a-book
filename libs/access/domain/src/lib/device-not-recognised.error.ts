/**
 * No session is open for this device: it never signed in, its session expired or was closed, or its
 * account is not allowed any more. One error for all: a refusal tells nobody which.
 */
export class DeviceNotRecognised extends Error {
  readonly kind = 'device-not-recognised';

  constructor() {
    super('No open session for this device');
    this.name = 'DeviceNotRecognised';
  }
}
