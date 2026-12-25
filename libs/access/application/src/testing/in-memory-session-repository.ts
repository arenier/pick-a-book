import {
  type Fingerprint,
  lastUseThatExpiresAt,
  Session,
  type SessionRepositoryPort,
} from '@pick-a-book/access-domain';

/** The sessions in memory, with the real adapter's rules: a closed session is never recreated. */
export class InMemorySessionRepository implements SessionRepositoryPort {
  readonly sessions = new Map<string, Session>();

  /** How many times a session was looked for: a refusal that costs no read is one of the rules. */
  reads = 0;

  async find(id: Fingerprint): Promise<Session | undefined> {
    this.reads += 1;
    return this.sessions.get(id.value);
  }

  async save(session: Session): Promise<void> {
    this.sessions.set(session.id.value, session);
  }

  async touch(id: Fingerprint, now: Date): Promise<void> {
    const session = this.sessions.get(id.value);
    if (session !== undefined) {
      const { account, createdAt } = session;
      this.sessions.set(id.value, Session.restore({ id, account, createdAt, lastUsedAt: now }));
    }
  }

  async delete(id: Fingerprint): Promise<void> {
    this.sessions.delete(id.value);
  }

  async deleteAll(): Promise<void> {
    this.sessions.clear();
  }

  async deleteExpired(now: Date): Promise<void> {
    const limit = lastUseThatExpiresAt(now).getTime();
    for (const [id, session] of this.sessions) {
      if (session.lastUsedAt.getTime() <= limit) {
        this.sessions.delete(id);
      }
    }
  }
}
