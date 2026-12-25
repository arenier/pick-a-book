import {
  AccountEmail,
  AccountNotAllowed,
  AllowedAccounts,
  type IdentificationFailure,
  IdentityNotProven,
  IdentityProviderUnavailable,
  Secret,
  SignInExpired,
} from '@pick-a-book/access-domain';
import { err, ok, unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import {
  InMemorySessionRepository,
  InMemorySignInAttemptRepository,
  ReadableSecrets,
  ScriptedIdentityProvider,
  secretNumber,
} from '../testing/index.js';
import { CompleteSignInUseCase } from './complete-sign-in.use-case.js';
import { StartSignInUseCase } from './start-sign-in.use-case.js';

const account = (raw: string) => unwrap(AccountEmail.of(raw));
const reader = account('lectrice@example.test');

const started = new Date('2026-03-01T08:00:00.000Z');
const aMinuteLater = new Date('2026-03-01T08:01:00.000Z');
const tenMinutesLater = new Date('2026-03-01T08:10:00.000Z');

/** The browser of the user, back from the provider with the state it left with. */
const itsReturn = {
  attemptId: secretNumber(1),
  state: secretNumber(2),
  query: 'code=abc&state=as-it-came',
  now: aMinuteLater,
};

/** The first secret drawn after the four of a sign-in under way: the new session. */
const newSessionId = secretNumber(5);

/** A sign-in under way, started from the history: what the return meets. */
async function aSignInUnderWay() {
  const sessions = new InMemorySessionRepository();
  const attempts = new InMemorySignInAttemptRepository();
  const provider = new ScriptedIdentityProvider();
  const secrets = new ReadableSecrets();
  const complete = new CompleteSignInUseCase(unwrap(AllowedAccounts.of([reader])), {
    sessions,
    attempts,
    provider,
    secrets,
  });
  await new StartSignInUseCase(sessions, attempts, provider, secrets).execute({
    returnTo: '#/historique',
    now: started,
  });
  return { complete, sessions, attempts, provider, secrets };
}

const theReader = async () => ok({ kind: 'identified', account: reader } as const);

describe('CompleteSignInUseCase, an allowed account', () => {
  it('opens a session under a new identifier', async () => {
    const { complete, provider, secrets, sessions } = await aSignInUnderWay();
    provider.willAnswer(theReader);

    const completed = await complete.execute(itsReturn);

    expect(completed).toStrictEqual(
      ok({ kind: 'signed-in', sessionId: newSessionId, returnTo: '#/historique' }),
    );
    const secret = unwrap(Secret.of(newSessionId));
    const session = sessions.sessions.get(secrets.fingerprint(secret).value);
    expect(session?.account).toStrictEqual(secrets.accountFingerprint(secret, reader));
    expect(session?.createdAt).toStrictEqual(aMinuteLater);
  });

  it('hands the return and the sign-in it belongs to over to the provider', async () => {
    const { complete, provider } = await aSignInUnderWay();

    await complete.execute(itsReturn);

    expect(provider.returns).toStrictEqual([
      { query: 'code=abc&state=as-it-came', nonce: secretNumber(3) },
    ]);
  });
});

describe('CompleteSignInUseCase, a sign-in that serves once', () => {
  // Consumed after the call, a sign-in could be replayed for as long as the provider takes.
  it('has already used the sign-in up when it asks the provider', async () => {
    const { complete, provider, attempts } = await aSignInUnderWay();
    let leftDuringTheCall = 1;
    provider.willAnswer(async () => {
      leftDuringTheCall = attempts.attempts.size;
      return theReader();
    });

    await complete.execute(itsReturn);

    expect(leftDuringTheCall).toBe(0);
  });

  it('refuses the same return a second time', async () => {
    const { complete, provider, sessions } = await aSignInUnderWay();
    provider.willAnswer(theReader);
    await complete.execute(itsReturn);

    const replayed = await complete.execute(itsReturn);

    expect(replayed).toStrictEqual(err({ error: new SignInExpired(), returnTo: '#/' }));
    expect(sessions.sessions.size).toBe(1);
  });
});

describe('CompleteSignInUseCase, a return that matches no sign-in', () => {
  it.each([
    ['no cookie', { ...itsReturn, attemptId: undefined }],
    ['another browser', { ...itsReturn, attemptId: secretNumber(9) }],
    ['no state', { ...itsReturn, state: undefined }],
    ['the state of another tab', { ...itsReturn, state: secretNumber(9) }],
    ['a state that is none', { ...itsReturn, state: 'guess' }],
    ['ten minutes gone', { ...itsReturn, now: tenMinutesLater }],
  ])('refuses %s without asking the provider', async (_case, command) => {
    const { complete, provider, sessions } = await aSignInUnderWay();
    provider.willAnswer(theReader);

    const completed = await complete.execute(command);

    expect(completed).toStrictEqual(err({ error: new SignInExpired(), returnTo: '#/' }));
    expect(provider.returns).toStrictEqual([]);
    expect(sessions.sessions.size).toBe(0);
  });

  it('leaves the sign-in under way when the state is that of another tab', async () => {
    const { complete, attempts } = await aSignInUnderWay();

    await complete.execute({ ...itsReturn, state: secretNumber(9) });

    expect(attempts.attempts.size).toBe(1);
  });
});

describe('CompleteSignInUseCase, nobody let in', () => {
  it('opens nothing and fails nothing when the user gives up', async () => {
    const { complete, provider, sessions } = await aSignInUnderWay();
    provider.willAnswer(async () => ok({ kind: 'given-up' }));

    const completed = await complete.execute(itsReturn);

    expect(completed).toStrictEqual(ok({ kind: 'given-up', returnTo: '#/historique' }));
    expect(sessions.sessions.size).toBe(0);
  });

  it('refuses an account that is not on the list, without saying which', async () => {
    const { complete, provider, sessions } = await aSignInUnderWay();
    provider.willAnswer(async () =>
      ok({ kind: 'identified', account: account('inconnu@example.test') }),
    );

    const completed = await complete.execute(itsReturn);

    expect(completed).toStrictEqual(
      err({ error: new AccountNotAllowed(), returnTo: '#/historique' }),
    );
    expect(JSON.stringify(completed)).not.toContain('inconnu');
    expect(sessions.sessions.size).toBe(0);
  });

  it.each<[string, IdentificationFailure]>([
    ['the provider does not vouch for the address', new AccountNotAllowed()],
    ['the proof is not one', new IdentityNotProven('nonce')],
    ['the provider is silent', new IdentityProviderUnavailable('timeout')],
  ])('opens nothing when %s', async (_case, failure) => {
    const { complete, provider, sessions } = await aSignInUnderWay();
    provider.willAnswer(async () => err(failure));

    const completed = await complete.execute(itsReturn);

    expect(completed).toStrictEqual(err({ error: failure, returnTo: '#/historique' }));
    expect(sessions.sessions.size).toBe(0);
  });
});
