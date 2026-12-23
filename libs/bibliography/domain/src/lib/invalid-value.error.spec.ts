import { describe, expect, it } from 'vitest';

import { InvalidValue } from './invalid-value.error.js';

describe('InvalidValue', () => {
  it('is told apart by its kind, and carries its reason for a human', () => {
    const error = new InvalidValue('CatalogName: cannot be empty');

    expect(error.kind).toBe('invalid-value');
    expect(error.message).toBe('CatalogName: cannot be empty');
  });
});
