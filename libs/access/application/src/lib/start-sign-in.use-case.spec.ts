import { ReturnAddress, Secret, Session, SignInAttempt } from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import {
  InMemorySessionRepository,
  InMemorySignInAttemptRepository,
  ReadableSecrets,
  ScriptedIdentityProvider,
  secretNumber,
} from '../testing/index.js';
import { StartSignInUseCase } from './start-sign-in.use-case.js';

const now = new Date('2026-03-01T08:00:00.000Z');

const attemptSecretOf = (started: { attemptId: string }) => unwrap(Secret.of(started.attemptId));

function aStart() {
  const secrets = new ReadableSecrets();
  const sessions = new InMemorySessionRepository();
  const attempts = new InMemorySignInAttemptRepository();
  const useCase = new StartSignInUseCase(
    sessions,
    attempts,
    new ScriptedIdentityProvider(),
    secrets,
  );
  return { useCase, secrets, sessions, attempts };
}

function aSessionOpenedAt(instant: string, secrets: ReadableSecrets) {
  const id = secrets.fingerprint(secrets.generate());
  return Session.open({ id, account: id, now: new Date(instant) });
}

function anAttemptStartedAt(instant: string, secrets: ReadableSecrets) {
  const secret = secrets.generate();
  return SignInAttempt.of({
    id: secrets.fingerprint(secret),
    state: secret,
    nonce: secret,
    codeVerifier: secret,
    returnAddress: ReturnAddress.startPage(),
    createdAt: new Date(instant),
  });
}

describe('StartSignInUseCase', () => {
  it('keeps what the return will have to prove, and says where to sign in', async () => {
    const { useCase, secrets, attempts } = aStart();

    const started = await useCase.execute({ returnTo: '#/historique', now });

    expect(started).toStrictEqual({
      attemptId: secretNumber(1),
      authorizationUrl: `https://provider.example/sign-in?state=${secretNumber(2)}`,
    });
    const kept = [...attempts.attempts.values()].map((attempt) => ({
      id: attempt.id.value,
      state: attempt.state.value,
      nonce: attempt.nonce.value,
      codeVerifier: attempt.codeVerifier.value,
      returnTo: attempt.returnAddress.value,
      createdAt: attempt.createdAt,
    }));
    expect(kept).toStrictEqual([
      {
        id: secrets.fingerprint(attemptSecretOf(started)).value,
        state: secretNumber(2),
        nonce: secretNumber(3),
        codeVerifier: secretNumber(4),
        returnTo: '#/historique',
        createdAt: now,
      },
    ]);
  });

  it('comes back to the start page when it is given another site', async () => {
    const { useCase, attempts } = aStart();

    await useCase.execute({ returnTo: 'https://ailleurs.example', now });

    expect(
      [...attempts.attempts.values()].map(({ returnAddress }) => returnAddress.value),
    ).toStrictEqual(['#/']);
  });
});

// No scheduled task deletes them: a sign-in is rare enough to do it.
describe('StartSignInUseCase, what expired', () => {
  it('deletes the sessions and the sign-ins that expired, and no other', async () => {
    const { useCase, secrets, sessions, attempts } = aStart();
    const openSession = aSessionOpenedAt('2026-02-01T08:00:00.000Z', secrets);
    const attemptUnderWay = anAttemptStartedAt('2026-03-01T07:55:00.000Z', secrets);
    await sessions.save(openSession);
    await sessions.save(aSessionOpenedAt('2025-08-01T08:00:00.000Z', secrets));
    await attempts.save(attemptUnderWay);
    await attempts.save(anAttemptStartedAt('2026-03-01T07:40:00.000Z', secrets));

    const { attemptId } = await useCase.execute({ returnTo: undefined, now });

    expect([...sessions.sessions.keys()]).toStrictEqual([openSession.id.value]);
    expect([...attempts.attempts.keys()]).toStrictEqual([
      attemptUnderWay.id.value,
      secrets.fingerprint(attemptSecretOf({ attemptId })).value,
    ]);
  });
});
