import {
  AccountEmail,
  AllowedAccounts,
  DeviceNotRecognised,
  Secret,
  Session,
} from '@pick-a-book/access-domain';
import { err, ok, unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { InMemorySessionRepository, ReadableSecrets, secretNumber } from '../testing/index.js';
import { RecogniseDeviceUseCase } from './recognise-device.use-case.js';

const account = (raw: string) => unwrap(AccountEmail.of(raw));
const reader = account('lectrice@example.test');
const friend = account('ami@example.test');

const lastUse = new Date('2026-03-01T08:00:00.000Z');
const anHourLater = new Date('2026-03-01T09:00:00.000Z');
const twoDaysLater = new Date('2026-03-03T08:00:00.000Z');
const aYearLater = new Date('2027-03-01T08:00:00.000Z');

const secrets = new ReadableSecrets();
const secret = unwrap(Secret.of(secretNumber(1)));

/** A device whose session was opened for the reader, and what it was opened with. */
async function aSignedInDevice() {
  const sessions = new InMemorySessionRepository();
  const id = secrets.fingerprint(secret);
  await sessions.save(
    Session.open({ id, account: secrets.accountFingerprint(secret, reader), now: lastUse }),
  );
  return {
    sessions,
    /** The use case as a boot with these allowed accounts builds it. */
    allowing: (...accounts: AccountEmail[]) =>
      new RecogniseDeviceUseCase(unwrap(AllowedAccounts.of(accounts)), sessions, secrets),
    lastUseKept: () => sessions.sessions.get(id.value)?.lastUsedAt.toISOString(),
  };
}

describe('RecogniseDeviceUseCase, a device it recognises', () => {
  it('writes nothing down within a day of the last use', async () => {
    const { allowing, lastUseKept } = await aSignedInDevice();

    const recognised = await allowing(friend, reader).execute({
      sessionId: secret.value,
      now: anHourLater,
    });

    expect(recognised).toStrictEqual(ok({ renewed: false }));
    expect(lastUseKept()).toBe('2026-03-01T08:00:00.000Z');
  });

  it('writes the use down once a day has passed', async () => {
    const { allowing, lastUseKept } = await aSignedInDevice();

    const recognised = await allowing(reader).execute({
      sessionId: secret.value,
      now: twoDaysLater,
    });

    expect(recognised).toStrictEqual(ok({ renewed: true }));
    expect(lastUseKept()).toBe('2026-03-03T08:00:00.000Z');
  });
});

describe('RecogniseDeviceUseCase, a device it does not recognise', () => {
  it.each([
    ['a session nobody opened', secretNumber(2), anHourLater],
    ['a session unused for 180 days', secret.value, aYearLater],
  ])('refuses %s', async (_case, sessionId, now) => {
    const { allowing, lastUseKept } = await aSignedInDevice();

    const recognised = await allowing(reader).execute({ sessionId, now });

    expect(recognised).toStrictEqual(err(new DeviceNotRecognised()));
    expect(lastUseKept()).toBe('2026-03-01T08:00:00.000Z');
  });

  it('reads nothing for a value that is no session', async () => {
    const { allowing, sessions } = await aSignedInDevice();

    const recognised = await allowing(reader).execute({ sessionId: 'guess', now: anHourLater });

    expect(recognised).toStrictEqual(err(new DeviceNotRecognised()));
    expect(sessions.reads).toBe(0);
  });

  // Refused only, the session would open again the day the account comes back: a lost phone too
  // (specs/005-authentication, FR-015).
  it('closes the session of an account taken off the list, for good', async () => {
    const { allowing, sessions } = await aSignedInDevice();
    const command = { sessionId: secret.value, now: anHourLater };

    const takenOff = await allowing(friend).execute(command);
    const backOnTheList = await allowing(friend, reader).execute(command);

    expect(takenOff).toStrictEqual(err(new DeviceNotRecognised()));
    expect(backOnTheList).toStrictEqual(err(new DeviceNotRecognised()));
    expect(sessions.sessions.size).toBe(0);
  });
});
