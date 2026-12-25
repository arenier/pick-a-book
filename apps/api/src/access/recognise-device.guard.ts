import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { RecogniseDeviceUseCase } from '@pick-a-book/access-application';

import { requestOf, responseOf } from '../http/exchange';
import { CLOCK, type Clock } from './access-tokens';
import { rememberDevice } from './recognised-device';
import { deviceIn, SessionCookie } from './session-cookie';

/**
 * Recognises the device behind a request, and hands its cookie out again when its use was just
 * written down. It refuses nobody: an open route wants to know too.
 */
@Injectable()
export class RecogniseDeviceGuard implements CanActivate {
  constructor(
    @Inject(RecogniseDeviceUseCase) private readonly recogniseDevice: RecogniseDeviceUseCase,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async canActivate(context: ExecutionContext): Promise<true> {
    const request = requestOf(context);
    const held = deviceIn(request.headers.cookie);
    if (held?.kind !== 'session') {
      return true;
    }

    const recognised = await this.recogniseDevice.execute({
      sessionId: held.secret,
      now: this.clock(),
    });
    if (recognised.ok) {
      rememberDevice(request, { sessionId: held.secret });
    }
    if (recognised.ok && recognised.value.renewed) {
      this.cookie.hold(responseOf(context), held);
    }
    return true;
  }
}
