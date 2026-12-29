import { useCallback, useState } from 'react';

import { photoProblem } from '../model/photo-constraints';
import type { UploadFailure } from '../model/upload-failure';
import type { UploadState } from '../model/upload-state';

export type InitialPhoto = File | 'lost';

/** Sends a photo, and tells once it is stored: its analysis comes after, and may fail. */
export type SubmitPhoto = (photo: File, onStored: () => void) => Promise<UploadState>;

interface PhotoUploadOptions {
  readonly submit: SubmitPhoto;
  readonly initialPhoto?: InitialPhoto;
  readonly onPhotoChange?: (photo?: File) => void;
}

/**
 * The state of the upload screen and its transitions (data-model.md#UploadState): pick a
 * photo, send it, start over.
 */
export function usePhotoUpload({ submit, initialPhoto, onPhotoChange }: PhotoUploadOptions) {
  const [photo, setPhoto] = useState(initialPhoto === 'lost' ? undefined : initialPhoto);
  const [state, setState] = useState(() => stateOnOpening(initialPhoto));
  // A file input cannot be emptied from React: bumping its key mounts a fresh one.
  const [pickerKey, setPickerKey] = useState(0);
  const uploading = state.status === 'uploading';

  // Told as it happens rather than from an effect: a photo may be chosen, or stored, once the
  // screen is off the page.
  const pick = useCallback(
    (file?: File) => {
      const picked = pickedPhoto(file);
      setPhoto(picked.photo);
      setState(picked.state);
      onPhotoChange?.(picked.photo);
    },
    [onPhotoChange],
  );

  const send = useCallback(async () => {
    // The disabled button already prevents it; this also covers a click that slipped
    // through before React re-rendered (FR-007).
    if (photo === undefined || uploading) {
      return;
    }
    setState({ status: 'uploading' });
    setState(await submit(photo, () => onPhotoChange?.()));
  }, [photo, uploading, submit, onPhotoChange]);

  // US4, FR-008: back to the start, without reloading the page.
  const startOver = useCallback(() => {
    pick();
    setPickerKey((key) => key + 1);
  }, [pick]);

  return {
    // The accepted photo, if any: a refused one is never kept, so never shown (FR-016).
    photo,
    state,
    pickerKey,
    uploading,
    canSend: photo !== undefined && !uploading && !isSentForGood(state),
    settled: state.status === 'success' || state.status === 'error',
    pick,
    send,
    startOver,
  };
}

interface PickedPhoto {
  readonly photo?: File;
  readonly state: UploadState;
}

/** Checked before any request: a refused file never reaches the network (FR-003). */
function pickedPhoto(file?: File): PickedPhoto {
  const problem = file === undefined ? undefined : photoProblem(file);

  return problem === undefined
    ? { photo: file, state: { status: 'idle' } }
    : { state: { status: 'error', failure: problem } };
}

/** The failures of an analysis whose photo the API kept. */
const KEPT_BY_API: ReadonlySet<UploadFailure> = new Set(['overdue', 'upstream', 'dailyQuota']);

const stateOnOpening = (initialPhoto: InitialPhoto | undefined): UploadState =>
  initialPhoto === 'lost' ? { status: 'error', failure: 'notKept' } : { status: 'idle' };

/**
 * Whether the photo is in the history, with its result or with an analysis to run again from there.
 * Sending it again would store it twice and pay for a second VLM call.
 */
const isSentForGood = (state: UploadState): boolean =>
  state.status === 'success' || (state.status === 'error' && KEPT_BY_API.has(state.failure));
