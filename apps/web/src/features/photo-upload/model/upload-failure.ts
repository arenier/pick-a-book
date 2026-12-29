/**
 * Why a photo was refused before sending — checked in this order, the first rule a file breaks
 * being the one the user is told about (FR-003, FR-009).
 */
export const PHOTO_PROBLEMS = ['unsupportedType', 'empty', 'tooLarge'] as const;

export type PhotoProblem = (typeof PHOTO_PROBLEMS)[number];

/**
 * Every way an upload can fail (data-model.md#UploadFailure, FR-006). A kind, never a sentence:
 * `model/` and `api/` do not know the interface's language — the screen words it (ADR 0011).
 */
export const UPLOAD_FAILURES = [
  ...PHOTO_PROBLEMS,
  // The photo chosen before signing in is gone: it has to be chosen again
  // (specs/005-authentication, FR-009).
  'notKept',
  'refused',
  // The analysis failed: the photo is kept, to be run again from the history.
  'upstream',
  // The day's analyses are used up: the photo is kept, to be run again from the history
  // (specs/002-upload-history, FR-015).
  'dailyQuota',
  // The day's uploads are used up: the photo is NOT kept, and is sent again tomorrow
  // (specs/002-upload-history, FR-017).
  'dailyUploadQuota',
  // Too many requests from this source in a short time: a minute's wait (FR-014).
  'rateLimited',
  // The analysis outlasted the wait: the photo is kept, and the analysis may still end on the
  // server. Told apart from `offline`, whose « try again » would pay for a second one.
  'overdue',
  'offline',
  'unexpected',
] as const;

export type UploadFailure = (typeof UPLOAD_FAILURES)[number];
