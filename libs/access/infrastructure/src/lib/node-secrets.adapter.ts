import { createHash, createHmac, randomBytes } from 'node:crypto';

import {
  type AccountEmail,
  Fingerprint,
  Secret,
  type SecretsPort,
} from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';

const SECRET_BYTES = 32;

/**
 * Secrets from the generator of Node, and SHA-256 fingerprints. No slow hash, the kind made for
 * passwords: 32 random bytes cannot be guessed, and this runs at every request.
 */
export class NodeSecretsAdapter implements SecretsPort {
  generate(): Secret {
    return unwrap(Secret.of(randomBytes(SECRET_BYTES).toString('base64url')));
  }

  fingerprint(secret: Secret): Fingerprint {
    return unwrap(Fingerprint.of(createHash('sha256').update(secret.value).digest('hex')));
  }

  accountFingerprint(sessionSecret: Secret, account: AccountEmail): Fingerprint {
    return unwrap(
      Fingerprint.of(createHmac('sha256', sessionSecret.value).update(account.value).digest('hex')),
    );
  }
}
