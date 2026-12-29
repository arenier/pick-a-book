import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Waiting } from './waiting';

describe('Waiting', () => {
  // `loading-states.md`: a wait is not a problem, and must not interrupt.
  it('announces what is waited for, politely', () => {
    render(<Waiting>Chargement…</Waiting>);

    expect(screen.getByRole('status').textContent).toBe('Chargement…');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
