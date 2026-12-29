import { createI18n, I18nProvider } from '@pick-a-book/shared-i18n';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { resources } from '../../../i18n/resources';
import { GoogleButton } from './google-button';

const ignored = () => {
  // This spec does not look at what the button does.
};

describe('GoogleButton', () => {
  it('starts the sign-in under the words of Google', () => {
    const onSignIn = vi.fn<() => void>();
    render(<GoogleButton disabled={false} onSignIn={onSignIn} />);

    fireEvent.click(screen.getByRole('button', { name: 'Se connecter avec Google' }));

    expect(onSignIn).toHaveBeenCalledOnce();
  });

  it('speaks English to an English-speaking browser', async () => {
    const english = await createI18n(resources, { language: 'en' });
    render(
      <I18nProvider i18n={english}>
        <GoogleButton disabled={false} onSignIn={ignored} />
      </I18nProvider>,
    );

    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeDefined();
  });

  // The words name the button already: the logo must not be read out a second time.
  it('carries the logo of Google, unannounced', () => {
    render(<GoogleButton disabled={false} onSignIn={ignored} />);

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('presentation')).toHaveProperty('width', 20);
  });

  it('stands still once pressed', () => {
    render(<GoogleButton disabled onSignIn={ignored} />);

    expect(screen.getByRole('button')).toHaveProperty('disabled', true);
  });

  // The class is the contract here: jsdom has no layout (`web-tests.md`).
  it('is 44 px high, and grows when its words wrap', () => {
    render(<GoogleButton disabled={false} onSignIn={ignored} />);

    expect([...screen.getByRole('button').classList]).toStrictEqual(
      expect.arrayContaining(['min-h-11', 'h-auto', 'whitespace-normal']),
    );
  });
});
