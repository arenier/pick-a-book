import type { IncomingMessage, ServerResponse } from 'node:http';

import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  Logger,
  Redirect,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { type CompleteSignInFailure, CompleteSignInUseCase } from '@pick-a-book/access-application';

import { ACCESS_GUARDS } from './access-guards';
import { CLOCK, type Clock, WEB_ORIGIN } from './access-tokens';
import { OpenRoute } from './open-route.decorator';
import { Device, type RecognisedDevice } from './recognised-device';
import { deviceIn, SessionCookie } from './session-cookie';
import { SignInCallbackFilter } from './sign-in-callback.filter';
import { landing, landingOf, START_PAGE } from './sign-in-landing';

interface SeeOther {
  readonly url: string;
  readonly statusCode: HttpStatus.SEE_OTHER;
}

const seeOther = (url: string): SeeOther => ({ url, statusCode: HttpStatus.SEE_OTHER });

/**
 * Where the provider brings the browser back (specs/005-authentication/contracts/access-api.md). It
 * always leads to the front. It is the one `GET` that changes something: the sign-in it uses up is
 * proven by the cookie and the `state` together, which no other site has.
 */
@Controller('sign-in/callback')
@UseGuards(...ACCESS_GUARDS)
@UseFilters(SignInCallbackFilter)
export class SignInCallbackController {
  private readonly logger = new Logger(SignInCallbackController.name);

  constructor(
    @Inject(CompleteSignInUseCase) private readonly completeSignIn: CompleteSignInUseCase,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
    @Inject(WEB_ORIGIN) private readonly webOrigin: string,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  @Get()
  @OpenRoute('The browser comes back to it before it is recognised')
  @Redirect()
  async complete(
    @Device() device: RecognisedDevice | undefined,
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<SeeOther> {
    if (device !== undefined) {
      return seeOther(landing(this.webOrigin, START_PAGE));
    }

    const held = deviceIn(request.headers.cookie);
    const query = queryOf(request);
    const completed = await this.completeSignIn.execute({
      attemptId: held?.kind === 'sign-in' ? held.secret : undefined,
      state: new URLSearchParams(query).get('state') ?? undefined,
      query,
      now: this.clock(),
    });
    if (!completed.ok) {
      return this.failed(completed.error, response);
    }

    if (completed.value.kind === 'signed-in') {
      this.cookie.hold(response, { kind: 'session', secret: completed.value.sessionId });
    } else {
      this.cookie.forget(response);
    }
    return seeOther(landing(this.webOrigin, completed.value.returnTo));
  }

  private failed(failure: CompleteSignInFailure, response: ServerResponse): SeeOther {
    // The errors of access quote neither the exchange nor the account.
    this.logger.warn(failure.error.message);
    const { notice, returnTo, cookie } = landingOf(failure);
    if (cookie === 'forgotten') {
      this.cookie.forget(response);
    }
    return seeOther(landing(this.webOrigin, returnTo, notice));
  }
}

/** All that follows the first « ? »: a value of the query may hold another. */
function queryOf({ url = '' }: IncomingMessage): string {
  const mark = url.indexOf('?');
  return mark === -1 ? '' : url.slice(mark + 1);
}
