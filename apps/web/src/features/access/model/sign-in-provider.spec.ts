import { describe, expect, it } from 'vitest';

import { signInProviderOver } from './sign-in-provider';

describe('signInProviderOver', () => {
  it('is Google on the public address', () => {
    expect(signInProviderOver('https:')).toBe('google');
  });

  it('is the fake sign-in on a page of development', () => {
    expect(signInProviderOver('http:')).toBe('development');
  });
});
