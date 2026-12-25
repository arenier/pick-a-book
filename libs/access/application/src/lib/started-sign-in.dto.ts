export interface StartedSignInDto {
  /** What the browser holds until it returns. A secret: it goes nowhere else. */
  readonly attemptId: string;
  readonly authorizationUrl: string;
}
