import { err, ok, type Result } from '@pick-a-book/shared-result';

import { CASCADE_STEPS, type CascadeStep } from './cascade-step.js';
import { InvalidValue } from './invalid-value.error.js';

export interface MatchingSettingsFields {
  /** The similarity a title must reach (research.md §5.3). */
  readonly titleThreshold: number;
  /** The similarity an author read must reach, under one of the record's forms. */
  readonly authorThreshold: number;
  /** The weight of the title in the combined score; the author weighs the rest. */
  readonly titleWeight: number;
  /** How far below the best work another work stays a candidate (research.md §5.6). */
  readonly margin: number;
  /** The most works an ambiguous book offers (FR-010: a phone screen). */
  readonly maxCandidates: number;
  /** The most records examined and not retained that an attempt keeps (research.md §9). */
  readonly maxExamined: number;
  /** The weight of the step that found the book in its reconciliation score (research.md §5.8). */
  readonly stepWeights: Readonly<Record<CascadeStep, number>>;
  /** The factor of a reconciliation score when no author was read (FR-021). */
  readonly noAuthorFactor: number;
}

/** The values measured by the study of issue #20 (research.md §5). */
const STUDY_VALUES: MatchingSettingsFields = {
  titleThreshold: 0.85,
  authorThreshold: 0.85,
  titleWeight: 0.7,
  margin: 0.1,
  maxCandidates: 5,
  maxExamined: 3,
  stepWeights: { title_and_author: 1, author_only: 0.95, title_only: 0.9, segment: 0.85 },
  noAuthorFactor: 0.8,
};

const isRatio = (value: number) => Number.isFinite(value) && value >= 0 && value <= 1;
const isCount = (value: number) => Number.isInteger(value) && value >= 1;

/**
 * The settings of the matching rule and of the reconciliation score, gathered so that the bench
 * can move them without touching the rules (research.md §5). The separators and the initial
 * articles are fixed rules of reading, not settings (data-model.md).
 */
export class MatchingSettings {
  private constructor(readonly fields: MatchingSettingsFields) {}

  static defaults(): MatchingSettings {
    return new MatchingSettings(STUDY_VALUES);
  }

  static of(fields: MatchingSettingsFields): Result<MatchingSettings, InvalidValue> {
    const ratios = {
      titleThreshold: fields.titleThreshold,
      authorThreshold: fields.authorThreshold,
      titleWeight: fields.titleWeight,
      margin: fields.margin,
      noAuthorFactor: fields.noAuthorFactor,
      ...Object.fromEntries(
        CASCADE_STEPS.map((step) => [`stepWeights.${step}`, fields.stepWeights[step]]),
      ),
    };
    for (const [name, value] of Object.entries(ratios)) {
      if (!isRatio(value)) {
        return err(new InvalidValue(`MatchingSettings: ${name} is not in [0, 1] (${value})`));
      }
    }
    for (const [name, value] of Object.entries({
      maxCandidates: fields.maxCandidates,
      maxExamined: fields.maxExamined,
    })) {
      if (!isCount(value)) {
        return err(new InvalidValue(`MatchingSettings: ${name} is not an integer >= 1 (${value})`));
      }
    }
    return ok(new MatchingSettings(fields));
  }
}
