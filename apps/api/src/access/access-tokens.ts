/** Injection token of the address of the application, front and API alike (ADR 0016). */
export const WEB_ORIGIN = 'WebOrigin';

/** Injection token of the clock: a day passes in a spec without waiting for it. */
export const CLOCK = 'Clock';

export type Clock = () => Date;
