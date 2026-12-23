import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatusLabel } from './status-label';

const ICON = (
  <svg>
    <title>drawing</title>
  </svg>
);

// A status said in words, with an icon of its own silhouette before them
// (specs/003-bibliographic-reconciliation/design-brief.md §3): the word carries the meaning, the
// icon helps the eye, and colour is not used at all.
describe('StatusLabel', () => {
  it('says the status in the words it is handed', () => {
    render(<StatusLabel icon={ICON}>Confirmé</StatusLabel>);

    expect(screen.getByText('Confirmé')).not.toBeNull();
  });

  it('shows the icon it is handed, hidden from assistive technologies', () => {
    render(<StatusLabel icon={ICON}>Confirmé</StatusLabel>);

    expect(screen.getByTitle('drawing').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('is quiet by default, in the margin grey', () => {
    const { container } = render(<StatusLabel icon={ICON}>Non vérifié</StatusLabel>);

    expect(container.firstElementChild?.className).toContain('text-muted-foreground');
  });

  // The one status that waits for the user stands out by its ink and weight, never by a colour.
  it('stands out in ink and weight when it asks for attention', () => {
    render(
      <StatusLabel icon={ICON} tone="attention">
        Ambigu
      </StatusLabel>,
    );

    const { className } = screen.getByText('Ambigu');
    expect(className).toContain('text-foreground');
    expect(className).toContain('font-medium');
  });
});
