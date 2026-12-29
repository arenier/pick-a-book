import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FailureAlert } from './failure-alert';

describe('FailureAlert', () => {
  it('alerts of what failed', () => {
    render(<FailureAlert>Impossible de joindre le serveur.</FailureAlert>);

    expect(screen.getByRole('alert').textContent).toBe('Impossible de joindre le serveur.');
  });
});
