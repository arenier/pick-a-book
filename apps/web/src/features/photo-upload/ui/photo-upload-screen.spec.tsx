import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UploadState } from '../model/upload-state';
import { PhotoUploadScreen } from './photo-upload-screen';

const aJpeg = () =>
  new File([new Uint8Array([0xff, 0xd8, 0xff])], 'IMG_0001.jpg', { type: 'image/jpeg' });

/** A submission the test settles by hand, to observe the screen while it is in flight. */
function aPendingSubmission() {
  const submitted: File[] = [];
  const resolvers: ((state: UploadState) => void)[] = [];
  const submit = async (file: File) => {
    submitted.push(file);
    return new Promise<UploadState>((resolve) => {
      resolvers.push(resolve);
    });
  };
  const settle = (state: UploadState) => {
    for (const resolve of resolvers) {
      resolve(state);
    }
  };

  return { submitted, submit, settle };
}

function choose(file: File) {
  fireEvent.change(screen.getByLabelText('Photo de l’étagère'), { target: { files: [file] } });
}

const sendButton = () => screen.getByRole('button', { name: 'Analyser la photo' });

describe('PhotoUploadScreen, happy path', () => {
  it('shows a loading state, then the detected books', async () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);

    choose(aJpeg());
    fireEvent.click(sendButton());

    expect(screen.getByRole('status').textContent).toBe(
      'Analyse de la photo en cours, cela peut prendre une trentaine de secondes…',
    );

    await act(async () => {
      submission.settle({
        status: 'success',
        scanId: 'scan-1',
        books: [{ author: 'Albert Camus', title: 'La Peste', confidence: 0.9 }],
      });
    });

    expect(screen.getByRole('listitem').textContent).toBe('La Peste — Albert Camus');
    expect(submission.submitted).toHaveLength(1);
  });

  it('cannot send before a photo is chosen', () => {
    render(<PhotoUploadScreen submit={aPendingSubmission().submit} />);

    expect(sendButton()).toHaveProperty('disabled', true);
  });
});

// A result is final for that photo: sending it again would create a second record and pay
// for a second VLM call. So would a photo already kept, whose analysis runs again from the history.
describe('PhotoUploadScreen, once a photo is settled', () => {
  it('cannot send the same photo again after a result', async () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);
    choose(aJpeg());
    fireEvent.click(sendButton());
    await act(async () => {
      submission.settle({ status: 'success', scanId: 'scan-1', books: [] });
    });

    expect(sendButton()).toHaveProperty('disabled', true);
  });

  // The photo is kept: starting over with another one stays possible.
  it.each([
    ['is overdue', 'overdue'],
    ['failed', 'upstream'],
    ['has to wait for tomorrow', 'dailyQuota'],
    ['was cut off', 'cutOff'],
    ['has to wait a minute', 'analysisRateLimited'],
    ['did not go through', 'analysisUnexpected'],
  ] as const)('cannot send the same photo again when its analysis %s', async (_how, failure) => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);
    choose(aJpeg());
    fireEvent.click(sendButton());
    await act(async () => {
      submission.settle({ status: 'error', failure });
    });

    expect(sendButton()).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Recommencer' })).toHaveProperty('disabled', false);
  });

  it('can try the same photo again when it could not be sent', async () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);
    choose(aJpeg());
    fireEvent.click(sendButton());
    await act(async () => {
      submission.settle({ status: 'error', failure: 'offline' });
    });

    expect(sendButton()).toHaveProperty('disabled', false);
  });
});

// FR-007: one submission at a time.
describe('PhotoUploadScreen, while a photo is being analysed', () => {
  it('disables both the picker and the send button', () => {
    render(<PhotoUploadScreen submit={aPendingSubmission().submit} />);

    choose(aJpeg());
    fireEvent.click(sendButton());

    expect(sendButton()).toHaveProperty('disabled', true);
    expect(screen.getByLabelText('Photo de l’étagère')).toHaveProperty('disabled', true);
  });

  it('never sends a second request', () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);

    choose(aJpeg());
    fireEvent.click(sendButton());
    fireEvent.click(sendButton());

    expect(submission.submitted).toHaveLength(1);
  });
});

// US2, FR-003: a file refused before sending never reaches the network.
describe('PhotoUploadScreen, with a file it cannot send', () => {
  it('explains why a non-image is refused, without sending it', () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);

    choose(new File(['%PDF'], 'devis.pdf', { type: 'application/pdf' }));

    expect(screen.getByRole('alert').textContent).toContain('JPEG, PNG, WebP ou HEIC');
    expect(sendButton()).toHaveProperty('disabled', true);
    expect(submission.submitted).toHaveLength(0);
  });

  it('explains why an oversized photo is refused, without sending it', () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);

    choose(new File([new Uint8Array(20 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' }));

    expect(screen.getByRole('alert').textContent).toContain('20 Mo');
    expect(sendButton()).toHaveProperty('disabled', true);
  });

  it('words the failure of a submission', async () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);

    choose(aJpeg());
    fireEvent.click(sendButton());
    await act(async () => {
      submission.settle({ status: 'error', failure: 'upstream' });
    });

    expect(screen.getByRole('alert').textContent).toBe(
      'Le service de reconnaissance ne répond pas pour le moment. Votre photo est conservée\u00A0: relancez l’analyse depuis l’historique dans quelques instants.',
    );
  });
});

// US4, FR-008: back to the start, without reloading the page.
const startOver = () => screen.getByRole('button', { name: 'Recommencer' });

describe('PhotoUploadScreen, starting over', () => {
  it.each([
    ['a result', { status: 'success', scanId: 'scan-1', books: [] }],
    ['an error', { status: 'error', failure: 'upstream' }],
  ] satisfies [string, UploadState][])(
    'comes back to the start after %s',
    async (_label, outcome) => {
      const submission = aPendingSubmission();
      render(<PhotoUploadScreen submit={submission.submit} />);
      choose(aJpeg());
      fireEvent.click(sendButton());
      await act(async () => {
        submission.settle(outcome);
      });

      fireEvent.click(startOver());

      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText('Aucun livre détecté sur cette photo.')).toBeNull();
      expect(sendButton()).toHaveProperty('disabled', true);
      expect(screen.getByLabelText<HTMLInputElement>('Photo de l’étagère').value).toBe('');
    },
  );

  it('offers no way back while nothing has happened yet', () => {
    render(<PhotoUploadScreen submit={aPendingSubmission().submit} />);

    expect(screen.queryByRole('button', { name: 'Recommencer' })).toBeNull();
  });
});

// US5, FR-016: the chosen photo stays on screen until another one replaces it or the user starts
// over.
const preview = () => screen.queryByRole('img', { name: 'Aperçu de l’étagère choisie' });

/** jsdom has no image to decode: the preview only needs an URL to point at. */
function stubObjectUrls() {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
}

describe('PhotoUploadScreen, showing the chosen photo', () => {
  stubObjectUrls();

  it('shows nothing before a photo is chosen', () => {
    render(<PhotoUploadScreen submit={aPendingSubmission().submit} />);

    expect(preview()).toBeNull();
  });

  it('shows the photo as soon as it is chosen, before sending it', () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);

    choose(aJpeg());

    expect(preview()?.getAttribute('src')).toBe('blob:preview');
    expect(submission.submitted).toHaveLength(0);
  });

  it('shows no photo once a refused file replaces it', () => {
    render(<PhotoUploadScreen submit={aPendingSubmission().submit} />);
    choose(aJpeg());

    choose(new File(['%PDF'], 'devis.pdf', { type: 'application/pdf' }));

    expect(preview()).toBeNull();
  });
});

describe('PhotoUploadScreen, once the chosen photo is sent', () => {
  stubObjectUrls();

  it('keeps showing it while it is analysed, then next to the result', async () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);
    choose(aJpeg());

    fireEvent.click(sendButton());
    expect(preview()).not.toBeNull();

    await act(async () => {
      submission.settle({ status: 'success', scanId: 'scan-1', books: [] });
    });
    expect(preview()).not.toBeNull();
  });

  it('keeps showing it next to a failure', async () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);
    choose(aJpeg());
    fireEvent.click(sendButton());

    await act(async () => {
      submission.settle({ status: 'error', failure: 'upstream' });
    });

    expect(preview()).not.toBeNull();
  });

  it('removes the photo on starting over', async () => {
    const submission = aPendingSubmission();
    render(<PhotoUploadScreen submit={submission.submit} />);
    choose(aJpeg());
    fireEvent.click(sendButton());
    await act(async () => {
      submission.settle({ status: 'success', scanId: 'scan-1', books: [] });
    });

    fireEvent.click(startOver());

    expect(preview()).toBeNull();
  });
});
