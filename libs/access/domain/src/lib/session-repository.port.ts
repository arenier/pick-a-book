import type { Fingerprint } from './fingerprint.js';
import type { Session } from './session.js';

export const SESSION_REPOSITORY_PORT = 'SessionRepositoryPort';

/** The open sessions. A storage that is down rejects: no failure is expected here. */
export interface SessionRepositoryPort {
  /** The session, expired or not: whether it still opens anything is the domain's word. */
  find(id: Fingerprint): Promise<Session | undefined>;
  save(session: Session): Promise<void>;
  /** Writes a use down. A session closed in the meantime stays closed: it is never recreated. */
  touch(id: Fingerprint, now: Date): Promise<void>;
  delete(id: Fingerprint): Promise<void>;
  deleteAll(): Promise<void>;
  deleteExpired(now: Date): Promise<void>;
}
