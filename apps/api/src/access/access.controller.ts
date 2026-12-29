import type { ServerResponse } from 'node:http';

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { SignOutUseCase, StartSignInUseCase } from '@pick-a-book/access-application';

import { ACCESS_GUARDS } from './access-guards';
import { alreadySignedIn, signInRequired } from './access-refusals';
import { CLOCK, type Clock } from './access-tokens';
import { OpenRoute } from './open-route.decorator';
import { Device, type RecognisedDevice } from './recognised-device';
import { SessionCookie } from './session-cookie';

/** Signing in and out (specs/005-authentication/contracts/access-api.md). */
@Controller()
@UseGuards(...ACCESS_GUARDS)
export class AccessController {
  constructor(
    @Inject(StartSignInUseCase) private readonly startSignIn: StartSignInUseCase,
    @Inject(SignOutUseCase) private readonly signOut: SignOutUseCase,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  @Get('session')
  @OpenRoute('It is how a device asks whether it is recognised')
  @HttpCode(HttpStatus.NO_CONTENT)
  recognise(@Device() device: RecognisedDevice | undefined): void {
    if (device === undefined) {
      throw signInRequired();
    }
  }

  @Post('sign-in')
  @OpenRoute('It is where a device that is not signed in starts')
  @HttpCode(HttpStatus.OK)
  async start(
    @Device() device: RecognisedDevice | undefined,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<{ readonly authorizationUrl: string }> {
    if (device !== undefined) {
      throw alreadySignedIn();
    }

    const { attemptId, authorizationUrl } = await this.startSignIn.execute({
      returnTo: returnToIn(body),
      now: this.clock(),
    });
    this.cookie.hold(response, { kind: 'sign-in', secret: attemptId });
    return { authorizationUrl };
  }

  @Delete('session')
  @OpenRoute('A device already forgotten gets the same answer')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOutThisDevice(
    @Device() device: RecognisedDevice | undefined,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    if (device !== undefined) {
      await this.signOut.execute({ from: 'this-device', sessionId: device.sessionId });
    }
    this.cookie.forget(response);
  }

  @Delete('sessions')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOutEveryDevice(@Res({ passthrough: true }) response: ServerResponse): Promise<void> {
    await this.signOut.execute({ from: 'every-device' });
    this.cookie.forget(response);
  }
}

/** The address to come back to, if the body says one: the domain says whether it is one of ours. */
function returnToIn(body: unknown): string | undefined {
  return typeof body === 'object' &&
    body !== null &&
    'returnTo' in body &&
    typeof body.returnTo === 'string'
    ? body.returnTo
    : undefined;
}
