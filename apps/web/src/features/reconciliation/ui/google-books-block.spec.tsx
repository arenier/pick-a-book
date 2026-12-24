import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ComplementState } from '../model/book-card-state';
import { GoogleBooksBlock } from './google-books-block';

const FOUND: ComplementState = {
  status: 'found',
  complement: {
    summary: 'Un résumé inventé.\n\nSa fin.',
    coverUrl: 'https://books.example/cover.jpg',
    link: 'https://books.example/volume',
    language: 'en',
  },
};
const FOUND_WITHOUT_COVER: ComplementState = {
  status: 'found',
  complement: { summary: 'Un résumé inventé.', link: 'https://books.example/volume' },
};
const SEARCHING: ComplementState = { status: 'searching' };

/** The cover is decorative: it has no role to be found by. */
const coverIn = (container: HTMLElement) => container.querySelector('img[alt=""]');

describe('GoogleBooksBlock', () => {
  it('announces the search in one discreet line', () => {
    render(<GoogleBooksBlock state={SEARCHING} />);

    expect(screen.getByRole('status').textContent).toBe('Recherche d’un résumé…');
  });

  it.each([{ status: 'none' }, { status: 'not_needed' }] as const)(
    'shows nothing at all: $status',
    (state) => {
      const { container } = render(<GoogleBooksBlock state={state} />);

      expect(container.childElementCount).toBe(0);
    },
  );

  // FR-012: the whole text, the logo its terms require, and a visible link to the book.
  it('shows the summary whole, then who gives it, and where', () => {
    const { container } = render(<GoogleBooksBlock state={FOUND} />);

    expect(container.querySelector('p')?.textContent).toBe('Un résumé inventé.\n\nSa fin.');
    expect(screen.getByRole('img', { name: 'Powered by Google' })).not.toBeNull();
    const link = screen.getByRole('link', { name: 'Voir sur Google Books (nouvel onglet)' });
    expect(link.getAttribute('href')).toBe('https://books.example/volume');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });

  // A French voice reading English is no reading (WCAG 3.1.2).
  it('says the language of the summary', () => {
    const { container } = render(<GoogleBooksBlock state={FOUND} />);

    expect(container.querySelector('p')?.getAttribute('lang')).toBe('en');
  });

  // Its grey letters disappear on the dark theme, and its terms forbid changing the file.
  it('keeps a light ground under the logo in both themes', () => {
    render(<GoogleBooksBlock state={FOUND} />);

    expect(screen.getByRole('img', { name: 'Powered by Google' }).className).toContain('bg-white');
  });
});

describe('GoogleBooksBlock, its cover', () => {
  it('shows the cover without telling Google which page asks', () => {
    const { container } = render(<GoogleBooksBlock state={FOUND} />);

    const cover = coverIn(container);
    expect(cover?.getAttribute('src')).toBe('https://books.example/cover.jpg');
    expect(cover?.getAttribute('referrerpolicy')).toBe('no-referrer');
  });

  it('closes up without a cover', () => {
    const { container } = render(<GoogleBooksBlock state={FOUND_WITHOUT_COVER} />);

    expect(coverIn(container)).toBeNull();
  });

  it('withdraws a cover that does not load', () => {
    const { container } = render(<GoogleBooksBlock state={FOUND} />);

    for (const cover of container.querySelectorAll('img[alt=""]')) {
      fireEvent.error(cover);
    }

    expect(coverIn(container)).toBeNull();
    expect(screen.getByRole('link')).not.toBeNull();
  });
});
