import { type CustomDecorator, SetMetadata } from '@nestjs/common';

export const OPEN_ROUTE = 'open-route';

/**
 * Opens a route to a device that is not signed in. Every other route is closed (ADR 0017), so the
 * reason is part of the declaration: it is what a reviewer reads.
 */
export function OpenRoute(reason: string): CustomDecorator {
  return SetMetadata(OPEN_ROUTE, reason);
}
