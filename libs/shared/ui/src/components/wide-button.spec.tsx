import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ArrivingButton, WideButton } from './wide-button';

describe('WideButton', () => {
  it('acts as a button', () => {
    const onClick = vi.fn<() => void>();
    render(<WideButton onClick={onClick}>Continuer</WideButton>);

    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  // The classes are the contract here: jsdom has no layout (`web-tests.md`).
  it('is 44 px high at least, and grows when its words wrap', () => {
    render(<WideButton>Continuer</WideButton>);

    const classes = [...screen.getByRole('button').classList];
    expect(classes).toStrictEqual(
      expect.arrayContaining(['w-full', 'min-h-11', 'h-auto', 'whitespace-normal']),
    );
    expect(classes).not.toContain('h-11');
    expect(classes).not.toContain('whitespace-nowrap');
  });

  it('leaves the focus where it is', () => {
    render(<WideButton>Continuer</WideButton>);

    expect(document.activeElement).toBe(document.body);
  });
});

describe('ArrivingButton', () => {
  it('takes the focus of the button it replaces', () => {
    render(<ArrivingButton>Annuler</ArrivingButton>);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Annuler' }));
  });
});
