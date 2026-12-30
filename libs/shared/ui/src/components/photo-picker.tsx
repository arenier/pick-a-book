import { useCallback, useRef, useState } from 'react';

import { Input } from './input.js';

export interface PhotoPickerProps {
  /** The visible label, from the slice's catalog: the component holds no text of its own. */
  readonly label: string;
  /** Media types the chooser offers. It narrows the choice, it does not validate. */
  readonly accept: readonly string[];
  readonly disabled: boolean;
  /** The photo chosen, or `undefined` when the choice was cancelled. */
  readonly onPick: (photo: File | undefined) => void;
}

/**
 * Chooses a photo: on a phone the camera as well as the gallery, a file chooser on a desktop.
 *
 * No `capture` attribute: it makes Chrome Android and Safari iOS open the camera straight away,
 * with no way left to pick an existing photo.
 */
export function PhotoPicker({ label, accept, disabled, onPick }: PhotoPickerProps) {
  const latest = useRef(onPick);
  latest.current = onPick;

  // Not `onChange`: React hears nothing of an input that left the page, and a phone keeps its camera
  // open while the page behind it changes. The photo taken meanwhile would be lost without a word.
  const [pick] = useState(() => (event: Event) => {
    if (event.currentTarget instanceof HTMLInputElement) {
      latest.current(event.currentTarget.files?.[0]);
    }
  });
  const listen = useCallback(
    (input: HTMLInputElement | null) => {
      input?.addEventListener('change', pick);
    },
    [pick],
  );

  return (
    <label className="flex flex-col gap-2 font-semibold">
      <span>{label}</span>
      <Input
        className="font-normal"
        type="file"
        accept={accept.join(',')}
        disabled={disabled}
        ref={listen}
      />
    </label>
  );
}
