import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { requestOf } from '../http/exchange';
import { signInRequired } from './access-refusals';
import { OPEN_ROUTE } from './open-route.decorator';
import { recognisedDevice } from './recognised-device';

/** Refuses a device that is not recognised, on every route that does not say it is open (ADR 0017). */
@Injectable()
export class SignedInGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): true {
    const reason: unknown = this.reflector.getAllAndOverride(OPEN_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (reason === undefined && recognisedDevice(requestOf(context)) === undefined) {
      throw signInRequired();
    }
    return true;
  }
}
