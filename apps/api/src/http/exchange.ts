import { IncomingMessage, ServerResponse } from 'node:http';

import type { ArgumentsHost } from '@nestjs/common';

/** The methods that only read (RFC 9110, « safe »). */
const SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);

/** The request of a route, proven: Nest hands it over untyped, whatever the platform. */
export function requestOf(host: ArgumentsHost): IncomingMessage {
  const request: unknown = host.switchToHttp().getRequest();
  if (!(request instanceof IncomingMessage)) {
    throw new TypeError('This route is not served over HTTP');
  }
  return request;
}

export function responseOf(host: ArgumentsHost): ServerResponse {
  const response: unknown = host.switchToHttp().getResponse();
  if (!isServerResponse(response)) {
    throw new TypeError('This route is not served over HTTP');
  }
  return response;
}

/** `instanceof` alone leaves the request of the response untyped. */
function isServerResponse(value: unknown): value is ServerResponse {
  return value instanceof ServerResponse;
}

/**
 * Whether a request only reads — judged by its method, so that a route added tomorrow is on the right
 * side without anyone remembering to say so.
 */
export function readsOnly(host: ArgumentsHost): boolean {
  return SAFE_METHODS.has(requestOf(host).method ?? '');
}
