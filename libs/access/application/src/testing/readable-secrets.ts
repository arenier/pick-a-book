import {
  type AccountEmail,
  Fingerprint,
  Secret,
  type SecretsPort,
} from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';

/** The nth secret a spec draws: `secret-1` padded to the length of a real one. */
export const secretNumber = (rank: number): string => `secret-${rank}`.padEnd(43, '_');

/**
 * Secrets drawn in order and fingerprints one can compute by hand. They keep the one rule the use
 * cases rest on: the same account under two sessions has two fingerprints.
 */
export class ReadableSecrets implements SecretsPort {
  private drawn = 0;

  generate(): Secret {
    this.drawn += 1;
    return unwrap(Secret.of(secretNumber(this.drawn)));
  }

  fingerprint(secret: Secret): Fingerprint {
    return hexadecimal(secret.value);
  }

  accountFingerprint(sessionSecret: Secret, account: AccountEmail): Fingerprint {
    return hexadecimal(`${account.value}|${sessionSecret.value}`);
  }
}

/** The first 32 bytes of a text, in hexadecimal: distinct texts of a spec stay distinct. */
function hexadecimal(text: string): Fingerprint {
  const digits = Array.from(new TextEncoder().encode(text), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return unwrap(Fingerprint.of(digits.padEnd(64, '0').slice(0, 64)));
}
