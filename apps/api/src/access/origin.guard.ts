import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';

import { readsOnly, requestOf } from '../http/exchange';
import { wrongOrigin } from './access-refusals';
import { WEB_ORIGIN } from './access-tokens';

/**
 * Lets a request that changes something through only when a page of the application sent it.
 * `SameSite=Lax` keeps the session out of the requests of another site, but not that site from having
 * a cookie set: it could start a sign-in, and replace the session of the user with another
 * (specs/005-authentication/research.md §5).
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(WEB_ORIGIN) private readonly webOrigin: string) {}

  canActivate(context: ExecutionContext): true {
    if (!readsOnly(context) && requestOf(context).headers.origin !== this.webOrigin) {
      throw wrongOrigin();
    }
    return true;
  }
}
