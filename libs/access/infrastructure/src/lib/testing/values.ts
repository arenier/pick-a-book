import { randomBytes } from 'node:crypto';

import { Fingerprint, Secret } from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';

/** Values no other case has, so that a spec never meets another's row. */
export const aSecret = (): Secret => unwrap(Secret.of(randomBytes(32).toString('base64url')));

export const aFingerprint = (): Fingerprint =>
  unwrap(Fingerprint.of(randomBytes(32).toString('hex')));
