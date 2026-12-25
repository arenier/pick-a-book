import { AccountEmail, Secret } from '@pick-a-book/access-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { NodeSecretsAdapter } from './node-secrets.adapter.js';

const secrets = new NodeSecretsAdapter();
const account = (raw: string) => unwrap(AccountEmail.of(raw));

describe('NodeSecretsAdapter', () => {
  it('never draws the same secret twice', () => {
    const drawn = Array.from({ length: 100 }, () => secrets.generate().value);

    expect(new Set(drawn).size).toBe(100);
  });

  // A known answer, computed apart: a fingerprint that changed would close every session.
  it('keeps the SHA-256 of a secret', () => {
    const secret = unwrap(Secret.of('A'.repeat(43)));

    expect(secrets.fingerprint(secret).value).toBe(
      '0f007385b6f9d4b7eeb2748605afe1a984a0a3bfa3f014d09e2a784ce9e5cd1a',
    );
  });

  it('finds the account of a session again, and no other', () => {
    const session = secrets.generate();
    const kept = secrets.accountFingerprint(session, account('lectrice@example.test'));

    expect(kept.equals(secrets.accountFingerprint(session, account('Lectrice@example.test')))).toBe(
      true,
    );
    expect(kept.equals(secrets.accountFingerprint(session, account('ami@example.test')))).toBe(
      false,
    );
  });

  // Two equal fingerprints would say that two devices are one person's, and a digest of the address
  // alone would confirm a guess (specs/005-authentication/research.md §4).
  it('gives one account two fingerprints under two sessions', () => {
    const reader = account('lectrice@example.test');

    expect(
      secrets
        .accountFingerprint(secrets.generate(), reader)
        .equals(secrets.accountFingerprint(secrets.generate(), reader)),
    ).toBe(false);
  });
});
