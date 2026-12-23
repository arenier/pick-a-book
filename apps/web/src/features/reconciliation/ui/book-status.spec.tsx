import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ReconciledBook } from '../model/reconciled-book';
import { BookStatus } from './book-status';

const base = { position: 0, read: { title: 'La Peste' } };
const LA_PESTE = { recordId: 'ark:/12148/cb1', title: 'La peste', authors: ['Camus, Albert'] };

const ONE_OF_EACH: readonly ReconciledBook[] = [
  {
    ...base,
    status: 'confirmed',
    reference: LA_PESTE,
    confirmedBy: 'automatic',
    titleOnly: false,
  },
  { ...base, status: 'ambiguous', candidates: [LA_PESTE] },
  { ...base, status: 'not_found' },
  { ...base, status: 'not_verified' },
];

const BEING_CHECKED: ReconciledBook = { ...base, status: 'checking' };

// The words say the status; the icon helps the eye tell them apart (design-brief.md §3).
describe('BookStatus', () => {
  it('gives each status an icon of its own silhouette', () => {
    const silhouettes = ONE_OF_EACH.map((book) => {
      const { container, unmount } = render(<BookStatus book={book} />);
      const drawing = container.querySelector('svg')?.innerHTML;
      unmount();
      return drawing;
    });

    expect(silhouettes).not.toContain(undefined);
    expect(new Set(silhouettes).size).toBe(ONE_OF_EACH.length);
  });

  it('shows none while the catalogue is asked', () => {
    render(<BookStatus book={BEING_CHECKED} />);

    expect(document.querySelector('svg')).toBeNull();
    expect(screen.queryByText(/./u)).toBeNull();
  });
});
