import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { UploadState } from '../model/upload-state';
import { PhotoUploadScreen, type PhotoUploadScreenProps } from './photo-upload-screen';

type RenderResult = NonNullable<PhotoUploadScreenProps['renderResult']>;

/** A submission that answers `state` at once. */
const answering = (state: UploadState) => async () => state;

const aJpeg = () =>
  new File([new Uint8Array([0xff, 0xd8, 0xff])], 'IMG_0001.jpg', { type: 'image/jpeg' });

const LA_PESTE = { author: 'Albert Camus', title: 'La Peste', confidence: 0.9 };

/** Chooses a photo and sends it to a submission that answers `state` at once. */
function sendAPhotoAnswered(state: UploadState, renderResult: RenderResult) {
  render(<PhotoUploadScreen submit={answering(state)} renderResult={renderResult} />);
  fireEvent.change(screen.getByLabelText('Photo de l’étagère'), {
    target: { files: [aJpeg()] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Analyser la photo' }));
}

// specs/003-bibliographic-reconciliation: the shell puts the reconciliation in place of the list.
describe('PhotoUploadScreen, with a result of its caller', () => {
  it('hands the caller the id of the scan and its books, in place of its own list', async () => {
    const renderResult = vi.fn<RenderResult>((result) => <p>{`résultat de ${result.scanId}`}</p>);

    sendAPhotoAnswered({ status: 'success', scanId: 'scan-1', books: [LA_PESTE] }, renderResult);

    await expect(screen.findByText('résultat de scan-1')).resolves.not.toBeNull();
    expect(renderResult).toHaveBeenLastCalledWith({ scanId: 'scan-1', books: [LA_PESTE] });
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  // specs/001-photo-upload, US1 scenario 3: an empty shelf keeps its own message.
  it('keeps « aucun livre détecté » for a shelf with no book, without calling the caller', async () => {
    const renderResult = vi.fn<RenderResult>(() => <p>résultat</p>);

    sendAPhotoAnswered({ status: 'success', scanId: 'scan-1', books: [] }, renderResult);

    await expect(screen.findByText('Aucun livre détecté sur cette photo.')).resolves.not.toBeNull();
    expect(renderResult).not.toHaveBeenCalled();
  });
});
