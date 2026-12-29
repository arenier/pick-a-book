import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { STORED_PHOTO_FAILURES, UPLOAD_FAILURES } from '../model/upload-failure';
import { FailureMessage } from './failure-message';

function wordingOf(failure: (typeof UPLOAD_FAILURES)[number]) {
  const { unmount } = render(<FailureMessage failure={failure} />);
  const text = screen.getByRole('alert').textContent;
  unmount();
  return text;
}

// FR-006, FR-009: every failure says what happened, in the interface's language (ADR 0011).
describe('FailureMessage', () => {
  it('words a failure for the user', () => {
    expect(wordingOf('upstream')).toBe(
      'Le service de reconnaissance ne répond pas pour le moment. Votre photo est conservée\u00A0: relancez l’analyse depuis l’historique dans quelques instants.',
    );
  });

  it('tells every failure apart', () => {
    const wordings = UPLOAD_FAILURES.map((failure) => wordingOf(failure));

    expect(new Set(wordings).size).toBe(UPLOAD_FAILURES.length);
  });

  it('never reads like "no book detected"', () => {
    const wordings = UPLOAD_FAILURES.map((failure) => wordingOf(failure));

    expect(wordings).not.toContain('Aucun livre détecté sur cette photo.');
  });
});

describe('FailureMessage, on whether the photo is kept', () => {
  // The photo cannot be sent again from here: each says where it is.
  it.each(STORED_PHOTO_FAILURES)('sends the user to the history after « %s »', (failure) => {
    expect(wordingOf(failure)).toContain('Votre photo est conservée');
    expect(wordingOf(failure)).toContain('l’historique');
  });

  // specs/002-upload-history, FR-014 and FR-015: a refusal of the cap keeps the photo, and says
  // where to run it again; a refusal of the limit by source only asks for a minute.
  it('tells the daily cap apart: the photo is kept, to be run again from the history', () => {
    expect(wordingOf('dailyQuota')).toBe(
      'Limite d’analyses du jour atteinte. Votre photo est conservée\u00A0: vous pourrez relancer l’analyse demain depuis l’historique.',
    );
  });

  // specs/002-upload-history, FR-017: a refused upload is not kept — the user sends it again.
  it('tells the daily cap on uploads apart: the photo is not kept, send it again tomorrow', () => {
    expect(wordingOf('dailyUploadQuota')).toBe(
      'Limite d’envois du jour atteinte. Votre photo n’a pas été conservée\u00A0: renvoyez-la demain.',
    );
  });

  // The photo is kept and its analysis may still end: sending it again would pay for a second one.
  it('tells an overdue analysis apart: the photo is kept, look in the history', () => {
    expect(wordingOf('overdue')).toBe(
      'L’analyse prend plus de temps que prévu. Votre photo est conservée\u00A0: retrouvez-la dans l’historique dans quelques minutes.',
    );
  });

  it('tells the limit by source apart: wait a minute', () => {
    expect(wordingOf('rateLimited')).toBe(
      'Trop de demandes en peu de temps. Patientez une minute puis réessayez.',
    );
  });
});
