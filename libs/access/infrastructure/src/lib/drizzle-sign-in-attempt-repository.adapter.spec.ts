import { ReturnAddress, SignInAttempt } from '@pick-a-book/access-domain';
import { describe, expect, it } from 'vitest';

import { aDatabaseOfItsOwn } from './testing/a-database-of-its-own.js';
import { DrizzleSignInAttemptRepositoryAdapter } from './drizzle-sign-in-attempt-repository.adapter.js';
import { aFingerprint, aSecret } from './testing/values.js';

const anAttempt = (createdAt = new Date('2026-03-01T08:00:00.123Z')) =>
  SignInAttempt.of({
    id: aFingerprint(),
    state: aSecret(),
    nonce: aSecret(),
    codeVerifier: aSecret(),
    returnAddress: ReturnAddress.of('#/historique'),
    createdAt,
  });

/** What an attempt holds, its secrets included: they hide from an equality of the whole. */
const contentOf = (attempt: SignInAttempt | undefined) => ({
  id: attempt?.id.value,
  state: attempt?.state.value,
  nonce: attempt?.nonce.value,
  codeVerifier: attempt?.codeVerifier.value,
  returnTo: attempt?.returnAddress.value,
  createdAt: attempt?.createdAt,
});

/** Runs against the Postgres of docker-compose. */
describe('DrizzleSignInAttemptRepositoryAdapter, one return', () => {
  const repository = new DrizzleSignInAttemptRepositoryAdapter(aDatabaseOfItsOwn());

  it('hands the attempt over once', async () => {
    const attempt = anAttempt();
    await repository.save(attempt);

    const first = await repository.consume(attempt.id, attempt.state);
    const second = await repository.consume(attempt.id, attempt.state);

    expect(contentOf(first)).toStrictEqual(contentOf(attempt));
    expect(second).toBeUndefined();
  });

  it('hands it over to one of two returns at the same time', async () => {
    const attempt = anAttempt();
    await repository.save(attempt);

    const returns = await Promise.all(
      Array.from({ length: 8 }, async () => repository.consume(attempt.id, attempt.state)),
    );

    expect(returns.filter((handed) => handed !== undefined)).toHaveLength(1);
  });

  // The return of another tab, or one that another site made up: the sign-in under way goes on.
  it('keeps the attempt when the state is that of another', async () => {
    const [attempt, another] = [anAttempt(), anAttempt()];
    await repository.save(attempt);
    await repository.save(another);

    await expect(repository.consume(attempt.id, another.state)).resolves.toBeUndefined();

    const kept = await repository.consume(attempt.id, attempt.state);
    expect(kept?.id).toStrictEqual(attempt.id);
  });
});

describe('DrizzleSignInAttemptRepositoryAdapter, all of them', () => {
  const repository = new DrizzleSignInAttemptRepositoryAdapter(aDatabaseOfItsOwn());

  it('deletes what expired, to the millisecond', async () => {
    const expired = anAttempt(new Date('2026-03-01T08:00:00.000Z'));
    const underWay = anAttempt(new Date('2026-03-01T08:00:00.001Z'));
    await repository.save(expired);
    await repository.save(underWay);

    await repository.deleteExpired(new Date('2026-03-01T08:10:00.000Z'));

    await expect(repository.consume(expired.id, expired.state)).resolves.toBeUndefined();
    const kept = await repository.consume(underWay.id, underWay.state);
    expect(kept?.id).toStrictEqual(underWay.id);
  });

  it('deletes them all', async () => {
    const attempt = anAttempt();
    await repository.save(attempt);

    await repository.deleteAll();

    await expect(repository.consume(attempt.id, attempt.state)).resolves.toBeUndefined();
  });
});
