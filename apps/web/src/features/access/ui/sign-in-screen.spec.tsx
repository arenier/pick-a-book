import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { AccessNotice } from '../model/access-state';
import { SignInScreen, type SignInScreenProps } from './sign-in-screen';

const NOTICE = {
  refused: 'Ce compte n’a pas accès à l’application.',
  unavailable: 'Google ne répond pas pour le moment. Réessayez dans quelques instants.',
  expired: 'Cette connexion n’est plus valable. Recommencez.',
  offline: 'Impossible de joindre l’application. Vérifiez le réseau puis réessayez.',
  rateLimited: 'Trop de demandes en peu de temps. Patientez une minute puis réessayez.',
  failed: 'L’application ne répond pas pour le moment. Réessayez dans quelques instants.',
  signedOut: 'Cet appareil est déconnecté.',
  signedOutEverywhere: 'Tous les appareils sont déconnectés.',
  othersStillSignedIn:
    'Cet appareil était déjà déconnecté. Les autres sont peut-être encore connectés\u00A0: connectez-vous pour les déconnecter.',
} satisfies Record<AccessNotice, string>;

const stays = async () => {
  // The page is still there.
};
/** The browser leaves: the page never hears of it again. */
const leaves = async () =>
  new Promise<void>(() => {
    // Held on purpose.
  });

function shown(props: Partial<SignInScreenProps> = {}) {
  return render(
    <SignInScreen provider="google" browser="own" photo="none" onSignIn={stays} {...props} />,
  );
}

const button = (name = 'Se connecter avec Google') => screen.getByRole('button', { name });

describe('SignInScreen', () => {
  it('says the application is private, and offers one way in', () => {
    shown();

    expect(screen.getByText(/^Cette application/u).textContent).toBe(
      'Cette application est privée\u00A0: il faut un compte autorisé pour l’ouvrir.',
    );
    expect(screen.getAllByRole('button')).toStrictEqual([button()]);
  });

  // The user gave up at Google, or opens the page for the first time: nothing went wrong.
  it('has nothing else to say by default', () => {
    shown();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('takes the focus to its heading: it replaces another screen', () => {
    shown();

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Connexion' }));
  });

  it('says a photo waits to be sent, without showing it', () => {
    shown({ photo: 'kept' });

    expect(
      screen.getByText(
        'Votre photo est gardée sur cet appareil. Vous la retrouverez après la connexion.',
      ),
    ).toBeDefined();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('sends the user of an embedded browser to their own', () => {
    shown({ browser: 'embedded' });

    expect(screen.getByText(/Ouvrez plutôt cette page dans Safari ou Chrome/u)).toBeDefined();
  });

  it('shows the fake sign-in of development for what it is', () => {
    shown({ provider: 'development' });

    expect(button('Se connecter (connexion factice)')).toBeDefined();
    expect(screen.queryByText(/Google/u)).toBeNull();
  });
});

// FR-008: each cause has its own message.
describe('SignInScreen, after something went wrong', () => {
  it.each(['unavailable', 'expired', 'offline', 'rateLimited', 'failed'] as const)(
    'alerts of « %s », with the same way in',
    (notice) => {
      shown({ notice });

      expect(screen.getByRole('alert').textContent).toBe(NOTICE[notice]);
      expect(button()).toBeDefined();
    },
  );

  it('offers another account when this one is refused', () => {
    shown({ notice: 'refused' });

    expect(screen.getByRole('alert').textContent).toBe(NOTICE.refused);
    expect(screen.getAllByRole('button')).toStrictEqual([button('Choisir un autre compte')]);
  });

  // The others are still in: that is not a success.
  it('alerts that the other devices were not signed out', () => {
    shown({ notice: 'othersStillSignedIn' });

    expect(screen.getByRole('alert').textContent).toBe(NOTICE.othersStillSignedIn);
  });

  it.each(['signedOut', 'signedOutEverywhere'] as const)(
    'reports « %s » without an alert: it is what the user asked for',
    (notice) => {
      shown({ notice });

      expect(screen.getByRole('status').textContent).toBe(NOTICE[notice]);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );
});

describe('SignInScreen, on the way to Google', () => {
  it('says so, and cannot be pressed twice', async () => {
    const onSignIn = vi.fn<SignInScreenProps['onSignIn']>(leaves);
    shown({ onSignIn });

    await act(async () => {
      fireEvent.click(button());
    });

    expect(screen.getByRole('status').textContent).toBe('Ouverture de Google…');
    expect(button()).toHaveProperty('disabled', true);
    expect(onSignIn).toHaveBeenCalledOnce();
  });

  it('can be pressed again when the page stays', async () => {
    shown();

    await act(async () => {
      fireEvent.click(button());
    });

    expect(screen.queryByRole('status')).toBeNull();
    expect(button()).toHaveProperty('disabled', false);
  });

  it('takes the last failure away while it tries again', async () => {
    shown({ notice: 'offline', onSignIn: leaves });

    await act(async () => {
      fireEvent.click(button());
    });

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
