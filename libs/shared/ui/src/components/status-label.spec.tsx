import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { STATUS_ICONS, StatusLabel } from './status-label';

// A status said in words, with an icon of its own silhouette before them
// (specs/003-bibliographic-reconciliation/design-brief.md §3): the word carries the meaning, the
// icon helps the eye, and colour is not used at all.
describe('StatusLabel', () => {
  it('says the status in the words it is handed', () => {
    render(<StatusLabel icon="check">Confirmé</StatusLabel>);

    expect(screen.getByText('Confirmé')).not.toBeNull();
  });

  it('shows a decorative icon, hidden from assistive technologies', () => {
    const { container } = render(<StatusLabel icon="check">Confirmé</StatusLabel>);

    const icon = container.querySelector('svg');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('[aria-label]')).toBeNull();
  });

  it('gives each icon a silhouette of its own', () => {
    const silhouettes = STATUS_ICONS.map((icon) => {
      const { container, unmount } = render(<StatusLabel icon={icon}>statut</StatusLabel>);
      const drawing = container.querySelector('svg')?.innerHTML;
      unmount();
      return drawing;
    });

    expect(new Set(silhouettes).size).toBe(STATUS_ICONS.length);
  });

  it('is quiet by default, in the margin grey', () => {
    const { container } = render(<StatusLabel icon="dashed">Non vérifié</StatusLabel>);

    expect(container.firstElementChild?.className).toContain('text-muted-foreground');
  });

  // The one status that waits for the user stands out by its ink and weight, never by a colour.
  it('stands out in ink and weight when it asks for attention', () => {
    render(
      <StatusLabel icon="question" tone="attention">
        Ambigu
      </StatusLabel>,
    );

    const { className } = screen.getByText('Ambigu');
    expect(className).toContain('text-foreground');
    expect(className).toContain('font-medium');
  });
});
