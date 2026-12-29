import {
  ConflictException,
  ForbiddenException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';

/*
 * The refusals of specs/005-authentication/contracts/access-api.md, each with the stable code the
 * front reads.
 */

/** The same words whether what was asked for exists or not (FR-002). */
export const signInRequired = () =>
  new UnauthorizedException({
    statusCode: HttpStatus.UNAUTHORIZED,
    message: 'This device is not signed in',
    code: 'SIGN_IN_REQUIRED',
  });

export const wrongOrigin = () =>
  new ForbiddenException({
    statusCode: HttpStatus.FORBIDDEN,
    message: 'This request does not come from the application',
    code: 'WRONG_ORIGIN',
  });

export const alreadySignedIn = () =>
  new ConflictException({
    statusCode: HttpStatus.CONFLICT,
    message: 'This device is already signed in',
    code: 'ALREADY_SIGNED_IN',
  });
