import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { Price } from './price.js';
import { kindOf } from './testing/results.js';

describe('Price', () => {
  it('keeps an amount in the currency it was printed in', () => {
    const price = unwrap(Price.of({ amount: 42, currency: 'FRF' }));

    expect([price.amount, price.currency]).toStrictEqual([42, 'FRF']);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('refuses an amount of %s', (amount) => {
    expect(kindOf(Price.of({ amount, currency: 'EUR' }))).toBe('invalid-value');
  });
});
