import { Module } from '@nestjs/common';

import type { Environment } from '../config/environment';
import { providersOfPorts } from './access-ports';
import { CLOCK, WEB_ORIGIN } from './access-tokens';
import { providersOfUseCases } from './access-use-cases';
import { AccessController } from './access.controller';
import { SessionCookie } from './session-cookie';
import { SignInCallbackController } from './sign-in-callback.controller';

/**
 * Composition root of the access context (ADR 0018): binds each port to its adapter, and holds what
 * is HTTP — the cookie, the guards, the routes.
 */
@Module({})
export class AccessModule {
  static withEnvironment(environment: Pick<Environment, 'signIn' | 'webOrigin'>) {
    return {
      module: AccessModule,
      controllers: [AccessController, SignInCallbackController],
      providers: [
        { provide: WEB_ORIGIN, useValue: environment.webOrigin },
        { provide: CLOCK, useValue: () => new Date() },
        { provide: SessionCookie, useValue: new SessionCookie(environment.webOrigin) },
        ...providersOfPorts(environment),
        ...providersOfUseCases(environment.signIn),
      ],
    };
  }
}
