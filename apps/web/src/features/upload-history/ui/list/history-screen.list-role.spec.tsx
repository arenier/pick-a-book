import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HistoryScreen, type ObserveEnd } from './history-screen';
import type { ListPage } from './use-history';

const aPageOfTwo: ListPage = async () => ({
  status: 'page',
  entries: [0, 1].map((index) => ({
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    sentAt: new Date(Date.UTC(2026, 8, 27, 14, index, 0)),
    outcome: { kind: 'books', count: 1 },
    hasThumbnail: false,
  })),
  next: null,
});

const neverReached: ObserveEnd = () => () => {
  // Nothing is watched: the end of the list plays no part here.
};

// The list has no bullets, and WebKit then drops its list semantics unless the role is restated
// (.claude/rules/frontend/semantic-html.md): jsdom cannot show it, so the attribute is the contract.
describe('HistoryScreen, for assistive technologies', () => {
  it('keeps its entries a list, without bullets', async () => {
    render(<HistoryScreen list={aPageOfTwo} observeEnd={neverReached} />);

    const list = await screen.findByRole('list');

    expect(list.getAttribute('role')).toBe('list');
  });
});
