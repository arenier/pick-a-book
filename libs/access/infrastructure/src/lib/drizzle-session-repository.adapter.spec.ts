import { AccountEmail, type Fingerprint, Session } from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { aDatabaseOfItsOwn } from './testing/a-database-of-its-own.js';
import { DrizzleSessionRepositoryAdapter } from './drizzle-session-repository.adapter.js';
import { NodeSecretsAdapter } from './node-secrets.adapter.js';
import { aFingerprint } from './testing/values.js';

const opened = new Date('2026-03-01T08:00:00.123Z');

const aSession = (now = opened) =>
  Session.open({ id: aFingerprint(), account: aFingerprint(), now });

/** Runs against the Postgres of docker-compose. */
function aRepository() {
  const pool = aDatabaseOfItsOwn();
  const repository = new DrizzleSessionRepositoryAdapter(pool);
  // oxlint-disable-next-line unicorn/no-array-callback-reference -- a port's `find`, not an array's
  return { pool, repository, read: async (id: Fingerprint) => repository.find(id) };
}

describe('DrizzleSessionRepositoryAdapter, one session', () => {
  const { repository, read } = aRepository();

  it('reads back the session it kept', async () => {
    const session = aSession();

    await repository.save(session);

    await expect(read(session.id)).resolves.toStrictEqual(session);
    await expect(read(aFingerprint())).resolves.toBeUndefined();
  });

  it('writes a use down, and leaves the opening as it was', async () => {
    const session = aSession();
    const { id, account, createdAt } = session;
    await repository.save(session);
    const lastUsedAt = new Date('2026-03-02T09:00:00.000Z');

    await repository.touch(id, lastUsedAt);

    await expect(read(id)).resolves.toStrictEqual(
      Session.restore({ id, account, createdAt, lastUsedAt }),
    );
  });

  // « Déconnecter partout » and a request of a device being closed, at the same time.
  it('does not open again a session closed in the meantime', async () => {
    const session = aSession();
    await repository.save(session);
    await repository.delete(session.id);

    await repository.touch(session.id, new Date('2026-03-02T09:00:00.000Z'));

    await expect(read(session.id)).resolves.toBeUndefined();
  });

  it('closes one session and leaves the others open', async () => {
    const [closed, open] = [aSession(), aSession()];
    await repository.save(closed);
    await repository.save(open);

    await repository.delete(closed.id);

    await expect(read(closed.id)).resolves.toBeUndefined();
    await expect(read(open.id)).resolves.toStrictEqual(open);
  });
});

describe('DrizzleSessionRepositoryAdapter, all of them', () => {
  const { repository, read } = aRepository();

  it('deletes what expired, to the millisecond', async () => {
    const expired = aSession(new Date('2026-01-01T08:00:00.000Z'));
    const open = aSession(new Date('2026-01-01T08:00:00.001Z'));
    await repository.save(expired);
    await repository.save(open);

    await repository.deleteExpired(new Date('2026-06-30T08:00:00.000Z'));

    await expect(read(expired.id)).resolves.toBeUndefined();
    await expect(read(open.id)).resolves.toStrictEqual(open);
  });

  it('closes them all', async () => {
    const [one, another] = [aSession(), aSession()];
    await repository.save(one);
    await repository.save(another);

    await repository.deleteAll();

    await expect(read(one.id)).resolves.toBeUndefined();
    await expect(read(another.id)).resolves.toBeUndefined();
  });
});

describe('DrizzleSessionRepositoryAdapter, what the database knows', () => {
  const { pool, repository } = aRepository();

  // specs/005-authentication, FR-011 and FR-012: whoever reads the database opens nothing with it,
  // and learns no address.
  it('holds neither what the device holds nor the address of the account', async () => {
    const secrets = new NodeSecretsAdapter();
    const secret = secrets.generate();
    const account = unwrap(AccountEmail.of('lectrice@example.test'));
    await repository.save(
      Session.open({
        id: secrets.fingerprint(secret),
        account: secrets.accountFingerprint(secret, account),
        now: opened,
      }),
    );

    const { rows } = await pool.query<{ row: string }>(
      'select access_sessions::text as row from access_sessions',
    );

    expect(rows).toHaveLength(1);
    expect(rows.at(0)?.row).not.toContain(secret.value);
    expect(rows.at(0)?.row).not.toContain('lectrice');
  });
});
