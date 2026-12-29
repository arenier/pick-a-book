import type { IncomingMessage } from 'node:http';

import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import { requestOf } from '../http/exchange';

/** A device that signed in, as the guard recognised it for the length of a request. */
export interface RecognisedDevice {
  /** A secret: it never leaves the cookie, but for the use cases that ask for it. */
  readonly sessionId: string;
}

/** Beside the requests rather than on them: nothing that logs a request can find it. */
const devices = new WeakMap<IncomingMessage, RecognisedDevice>();

export function rememberDevice(request: IncomingMessage, device: RecognisedDevice): void {
  devices.set(request, device);
}

export function recognisedDevice(request: IncomingMessage): RecognisedDevice | undefined {
  return devices.get(request);
}

/** The recognised device of the request, or `undefined`: a parameter of an open route. */
export const Device = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  recognisedDevice(requestOf(context)),
);
