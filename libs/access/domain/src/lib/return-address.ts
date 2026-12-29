/**
 * `#/`, then what a browser writes there: 200 characters in all, none of which could end a header,
 * and no second slash, which would name another site.
 */
const ADDRESS_OF_THE_APPLICATION = /^#\/(?!\/)[\u0021-\u007E]{0,198}$/u;

const START_PAGE = '#/';

/**
 * Where the browser lands after a sign-in: an address of the application, and nothing else
 * (specs/005-authentication, FR-007). Whatever is not one becomes the start page, so that a
 * sign-in never fails for it.
 */
export class ReturnAddress {
  private constructor(readonly value: string) {}

  static of(raw: string | undefined): ReturnAddress {
    return raw !== undefined && ADDRESS_OF_THE_APPLICATION.test(raw)
      ? new ReturnAddress(raw)
      : ReturnAddress.startPage();
  }

  static startPage(): ReturnAddress {
    return new ReturnAddress(START_PAGE);
  }
}
