import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FULL_DETAILS } from '../testing/book-details';
import { BookCard } from './book-card';

// The day of a record is a day, not an instant: midnight UTC is the day before in New York. In a
// file of its own: i18next keeps the first formatter it makes, with the time zone of that moment.
describe('BookCard, read west of Greenwich', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('dates the record of the day the catalogue gives', () => {
    vi.stubEnv('TZ', 'America/New_York');

    render(<BookCard details={FULL_DETAILS} />);

    expect(screen.getByText(/mise à jour le 11 octobre 2021/u)).not.toBeNull();
  });
});
