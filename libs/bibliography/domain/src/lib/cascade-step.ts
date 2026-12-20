/**
 * The steps of the cascade, from the narrowest query to the widest (ADR 0014): the step that found
 * a book weighs on its reconciliation score and is kept for the error analysis (SC-007).
 */
export const CASCADE_STEPS = ['title_and_author', 'author_only', 'title_only', 'segment'] as const;
export type CascadeStep = (typeof CASCADE_STEPS)[number];

/** Reads a step back from storage, where it is plain text. */
export function isCascadeStep(value: unknown): value is CascadeStep {
  return CASCADE_STEPS.some((step) => step === value);
}
