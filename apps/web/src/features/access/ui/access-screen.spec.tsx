import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { AccessFailure } from '../model/access-state';
import { AccessScreen } from './access-screen';
import { useSignOut, type SignOut } from './use-sign-out';

/** The screen, with whoever holds it: it signs out by `attempt`. */
function HeldScreen({ attempt }: { readonly attempt: SignOut }) {
  return <AccessScreen {...useSignOut(attempt)} />;
}

const signsOut: SignOut = async () => {
  // Signed out: the shell takes the screen away.
};
const failing =
  (failure: AccessFailure): SignOut =>
  async () =>
    failure;
/** Never answers: the screen stays as it is while it waits. */
const waits: SignOut = async () =>
  new Promise(() => {
    // Held on purpose.
  });

const button = (name: string) => screen.getByRole('button', { name });
const THIS_DEVICE = 'Se déconnecter de cet appareil';
const EVERY_DEVICE = 'Déconnecter tous les appareils';
const CONFIRM = 'Tout déconnecter';

async function press(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(button(name));
  });
}

describe('AccessScreen', () => {
  it('takes the focus to its heading, and says what each action does', () => {
    render(<HeldScreen attempt={signsOut} />);

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Accès' }));
    expect(
      screen.getByText('Il faudra vous reconnecter pour rouvrir l’application sur cet appareil.'),
    ).toBeDefined();
    expect(
      screen.getByText(
        'À utiliser si un téléphone est perdu ou prêté. Cet appareil sera déconnecté aussi.',
      ),
    ).toBeDefined();
  });

  it('signs this device out at once: signing in again takes two touches', async () => {
    const onSignOut = vi.fn<SignOut>(signsOut);
    render(<HeldScreen attempt={onSignOut} />);

    await press(THIS_DEVICE);

    expect(onSignOut).toHaveBeenCalledExactlyOnceWith('thisDevice');
  });
});

describe('AccessScreen, signing every device out', () => {
  it('asks for a confirmation in place, with the focus on the way back', async () => {
    const onSignOut = vi.fn<SignOut>(signsOut);
    render(<HeldScreen attempt={onSignOut} />);

    await press(EVERY_DEVICE);

    expect(onSignOut).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: EVERY_DEVICE })).toBeNull();
    expect(document.activeElement).toBe(button('Annuler'));
  });

  it('signs them out once confirmed', async () => {
    const onSignOut = vi.fn<SignOut>(signsOut);
    render(<HeldScreen attempt={onSignOut} />);
    await press(EVERY_DEVICE);

    await press(CONFIRM);

    expect(onSignOut).toHaveBeenCalledExactlyOnceWith('everyDevice');
  });

  it('gives the button and the focus back when the user changes their mind', async () => {
    const onSignOut = vi.fn<SignOut>(signsOut);
    render(<HeldScreen attempt={onSignOut} />);
    await press(EVERY_DEVICE);

    await press('Annuler');

    expect(onSignOut).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button(EVERY_DEVICE));
  });
});

describe('AccessScreen, while it signs out', () => {
  it('waits on this device, and leaves the other action alone', async () => {
    render(<HeldScreen attempt={waits} />);

    await press(THIS_DEVICE);

    expect(screen.getByRole('status').textContent).toBe('Déconnexion en cours…');
    expect(button(THIS_DEVICE)).toHaveProperty('disabled', true);
    expect(button(EVERY_DEVICE)).toHaveProperty('disabled', true);
  });

  it('waits on every device, and can no longer be cancelled', async () => {
    render(<HeldScreen attempt={waits} />);
    await press(EVERY_DEVICE);

    await press(CONFIRM);

    expect(screen.getByRole('status').textContent).toBe('Déconnexion en cours…');
    expect(button(THIS_DEVICE)).toHaveProperty('disabled', true);
    expect(button(CONFIRM)).toHaveProperty('disabled', true);
    expect(button('Annuler')).toHaveProperty('disabled', true);
  });
});

describe('AccessScreen, when it could not sign out', () => {
  // Cut or failed on its way, the answer may have been a success: only a refusal is certain.
  it.each([
    [
      'offline',
      'Impossible de joindre l’application\u00A0: la déconnexion n’est pas confirmée. Vérifiez le réseau puis réessayez.',
    ],
    [
      'rateLimited',
      'Trop de demandes en peu de temps\u00A0: rien n’a été déconnecté. Patientez une minute puis réessayez.',
    ],
    [
      'failed',
      'L’application ne répond pas pour le moment\u00A0: la déconnexion n’est pas confirmée. Réessayez dans quelques instants.',
    ],
  ] as const)('says what became of it when « %s »', async (failure, message) => {
    render(<HeldScreen attempt={failing(failure)} />);

    await press(THIS_DEVICE);

    expect(screen.getByRole('alert').textContent).toBe(message);
    expect(document.activeElement).toBe(button('Réessayer'));
  });

  it('tries the same thing again, without asking twice', async () => {
    const onSignOut = vi.fn<SignOut>(signsOut).mockResolvedValueOnce('offline');
    render(<HeldScreen attempt={onSignOut} />);
    await press(EVERY_DEVICE);
    await press(CONFIRM);

    await press('Réessayer');

    expect(onSignOut.mock.calls).toStrictEqual([['everyDevice'], ['everyDevice']]);
  });

  it('leaves the other action within reach', async () => {
    render(<HeldScreen attempt={failing('offline')} />);

    await press(THIS_DEVICE);

    expect(button(EVERY_DEVICE)).toHaveProperty('disabled', false);
  });
});
