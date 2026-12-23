import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { Isbn } from './isbn.js';
import { kindOf } from './testing/results.js';

describe('Isbn', () => {
  it.each([
    ['thirteen digits', '978-2-09-249358-8', '9782092493588'],
    ['ten digits', '2-07-036002-4', '2070360024'],
    ['ten digits that end with an X', '2-02-000030-x', '202000030X'],
  ])('keeps the digits of %s', (_case, raw, value) => {
    expect(unwrap(Isbn.of(raw)).value).toBe(value);
  });

  it.each([
    ['a wrong check digit', '978-2-09-249358-9'],
    ['a missing digit', '978-2-09-249358'],
    ['an X among thirteen digits', '978-2-09-249358-X'],
    ['nothing', ''],
  ])('refuses %s', (_case, raw) => {
    expect(kindOf(Isbn.of(raw))).toBe('invalid-value');
  });

  it('is the same book number written with ten digits or thirteen', () => {
    const short = unwrap(Isbn.of('2-07-036002-4'));

    expect(short.equals(unwrap(Isbn.of('978-2-07-036002-4')))).toBe(true);
    expect(short.equals(unwrap(Isbn.of('978-2-09-249358-8')))).toBe(false);
  });
});
