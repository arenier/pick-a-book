/** Why a complement source gave nothing: what an operator would act on differently. */
export type ComplementUnavailableCause = 'unavailable' | 'quota' | 'refused' | 'invalid_response';

/**
 * The complement source could not answer. Tolerated: its block is left out, and the book stays
 * confirmed (ADR 0014, specs/004-bibliographic-enrichment FR-015).
 */
export class ComplementUnavailable extends Error {
  readonly kind = 'complement-unavailable';

  constructor(override readonly cause: ComplementUnavailableCause) {
    super(`The complement source failed: ${cause}`);
    this.name = 'ComplementUnavailable';
  }
}
