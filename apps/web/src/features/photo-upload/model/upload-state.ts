import type { DetectedBook } from './detected-book';
import type { UploadFailure } from './upload-failure';

/** What a photo sent and analysed comes back with. */
export interface SucceededScan {
  /** The id `POST /shelf-photos` gave the photo: what its books are reconciled by. */
  readonly scanId: string;
  readonly books: readonly DetectedBook[];
}

/**
 * What the upload screen shows — one state at a time, never two true at once
 * (specs/001-photo-upload, data-model.md#UploadState).
 *
 * `idle → uploading → success | error`, then back to `idle` on "start over". Nothing leaves
 * `uploading` for `uploading`: one submission at a time (FR-007).
 */
export type UploadState =
  | { readonly status: 'idle' }
  | { readonly status: 'uploading' }
  | ({ readonly status: 'success' } & SucceededScan)
  | { readonly status: 'error'; readonly failure: UploadFailure };
