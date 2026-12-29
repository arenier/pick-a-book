import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { UploadState } from '../model/upload-state';
import { PhotoUploadScreen } from './photo-upload-screen';

const aJpeg = (name = 'etagere.jpg') =>
  new File([new Uint8Array([0xff, 0xd8, 0xff])], name, { type: 'image/jpeg' });

const SENT: UploadState = { status: 'success', scanId: 'scan-1', books: [] };
const sendsWell = async () => SENT;

const choose = (file: File) => {
  fireEvent.change(screen.getByLabelText('Photo de l’étagère'), { target: { files: [file] } });
};
const sendButton = () => screen.getByRole('button', { name: 'Analyser la photo' });

// specs/005-authentication, FR-009: a photo survives a sign-in made between its choice and its sending.
describe('PhotoUploadScreen, given back the photo kept while signing in', () => {
  it('shows it ready to be analysed, and sends nothing by itself', () => {
    const submit = vi.fn<(photo: File) => Promise<UploadState>>();

    render(<PhotoUploadScreen submit={submit} initialPhoto={aJpeg()} />);

    expect(screen.getByRole('img', { name: 'Aperçu de l’étagère choisie' })).toBeDefined();
    expect(sendButton()).toHaveProperty('disabled', false);
    expect(submit).not.toHaveBeenCalled();
  });

  it('sends that photo when the user asks', async () => {
    const photo = aJpeg();
    const submit = vi.fn<(photo: File) => Promise<UploadState>>(async () => SENT);
    render(<PhotoUploadScreen submit={submit} initialPhoto={photo} />);

    await act(async () => {
      fireEvent.click(sendButton());
    });

    expect(submit).toHaveBeenCalledExactlyOnceWith(photo, expect.any(Function));
  });

  it('says so when it could not be kept, and waits for another', () => {
    render(<PhotoUploadScreen submit={sendsWell} initialPhoto="lost" />);

    expect(screen.getByRole('alert').textContent).toBe(
      'Votre photo n’a pas pu être gardée pendant la connexion. Reprenez-la ou choisissez-la de nouveau.',
    );
    expect(sendButton()).toHaveProperty('disabled', true);

    choose(aJpeg());

    expect(screen.queryByRole('alert')).toBeNull();
    expect(sendButton()).toHaveProperty('disabled', false);
  });
});

/** The screen over an API that stores the photo or not, then answers `answer`. */
function rendered(answer: UploadState, photoIs: 'stored' | 'refused' = 'stored') {
  const api = {
    submit: async (_photo: File, onStored: () => void) => {
      if (photoIs === 'stored') {
        onStored();
      }

      return answer;
    },
  };
  const onPhotoChange = vi.fn<(photo: File | undefined) => void>();
  render(<PhotoUploadScreen submit={api.submit} onPhotoChange={onPhotoChange} />);

  return onPhotoChange;
}

const send = async () => {
  await act(async () => {
    fireEvent.click(sendButton());
  });
};

// FR-022: whoever keeps the photo while the user signs in forgets it as soon as it is of no use.
describe('PhotoUploadScreen, telling which photo is still to be sent', () => {
  it('tells of the photo chosen, then of the one that replaces it', () => {
    const [first, second] = [aJpeg('first.jpg'), aJpeg('second.jpg')];
    const onPhotoChange = rendered(SENT);

    choose(first);
    choose(second);

    expect(onPhotoChange.mock.calls).toStrictEqual([[first], [second]]);
  });

  it('tells there is none when the one chosen cannot be sent', () => {
    const onPhotoChange = rendered(SENT);

    choose(new File([], 'empty.jpg', { type: 'image/jpeg' }));

    expect(onPhotoChange.mock.lastCall).toStrictEqual([undefined]);
  });

  it('says nothing of a photo that could not be stored: it is still to be sent', async () => {
    const photo = aJpeg();
    const onPhotoChange = rendered({ status: 'error', failure: 'offline' }, 'refused');
    choose(photo);

    await send();

    expect(onPhotoChange.mock.calls).toStrictEqual([[photo]]);
  });

  it('tells there is none once it was given up', async () => {
    const onPhotoChange = rendered({ status: 'error', failure: 'offline' }, 'refused');
    choose(aJpeg());
    await send();

    fireEvent.click(screen.getByRole('button', { name: 'Recommencer' }));

    expect(onPhotoChange.mock.lastCall).toStrictEqual([undefined]);
  });

  // The analysis may then fail or be refused: the photo is in the history, to be analysed there.
  it('tells there is none as soon as it is stored', async () => {
    const photo = aJpeg();
    const onPhotoChange = rendered({ status: 'error', failure: 'unexpected' });
    choose(photo);

    await send();

    expect(onPhotoChange.mock.calls).toStrictEqual([[photo], []]);
  });
});
