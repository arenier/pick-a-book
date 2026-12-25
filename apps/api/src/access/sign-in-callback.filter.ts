import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

import { logUnexpected } from '../http/log-unexpected';
import { landing, START_PAGE } from './sign-in-landing';
import { WEB_ORIGIN } from './access-tokens';

/**
 * The route where the provider brings the browser back is a page for whoever is there: a JSON error
 * would be the end of the road. The limit reached and the failure nobody expected lead to the front
 * too, which says that the sign-in failed.
 */
@Injectable()
@Catch()
export class SignInCallbackFilter implements ExceptionFilter {
  private readonly logger = new Logger(SignInCallbackFilter.name);

  constructor(
    @Inject(WEB_ORIGIN) private readonly webOrigin: string,
    @Inject(HttpAdapterHost) private readonly adapterHost: HttpAdapterHost,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    if (!(exception instanceof HttpException)) {
      logUnexpected(this.logger, exception);
    }
    this.adapterHost.httpAdapter.redirect(
      host.switchToHttp().getResponse<unknown>(),
      303,
      landing(this.webOrigin, START_PAGE, 'failed'),
    );
  }
}
