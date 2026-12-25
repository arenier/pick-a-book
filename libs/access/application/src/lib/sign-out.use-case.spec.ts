import { Secret, Session } from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  InMemorySessionRepository,
  InMemorySignInAttemptRepository,
  ReadableSecrets,
  ScriptedIdentityProvider,
  secretNumber,
} from '../testing/index.js';
import { SignOutUseCase } from './sign-out.use-case.js';
import { StartSignInUseCase } from './start-sign-in.use-case.js';

const now = new Date('2026-03-01T08:00:00.000Z');
const phone = secretNumber(101);
const tablet = secretNumber(102);

describe('SignOutUseCase', () => {
  const secrets = new ReadableSecrets();
  let sessions: InMemorySessionRepository;
  let attempts: InMemorySignInAttemptRepository;
  let signOut: SignOutUseCase;

  const idOf = (sessionId: string) => secrets.fingerprint(unwrap(Secret.of(sessionId)));

  beforeEach(async () => {
    sessions = new InMemorySessionRepository();
    attempts = new InMemorySignInAttemptRepository();
    signOut = new SignOutUseCase(sessions, attempts, secrets);
    await sessions.save(Session.open({ id: idOf(phone), account: idOf(phone), now }));
    await sessions.save(Session.open({ id: idOf(tablet), account: idOf(tablet), now }));
    await new StartSignInUseCase(
      sessions,
      attempts,
      new ScriptedIdentityProvider(),
      secrets,
    ).execute({ returnTo: '#/', now });
  });

  it('closes this device alone', async () => {
    await signOut.execute({ from: 'this-device', sessionId: phone });

    expect([...sessions.sessions.keys()]).toStrictEqual([idOf(tablet).value]);
    expect(attempts.attempts.size).toBe(1);
  });

  it('does nothing for a value that is no session', async () => {
    await signOut.execute({ from: 'this-device', sessionId: 'guess' });

    expect(sessions.sessions.size).toBe(2);
  });

  // A sign-in left open would become a session a moment after every device was closed.
  it('closes every device, and the sign-ins under way with them', async () => {
    await signOut.execute({ from: 'every-device' });

    expect(sessions.sessions.size).toBe(0);
    expect(attempts.attempts.size).toBe(0);
  });
});
