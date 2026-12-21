import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { ShelfBookRef } from './shelf-book-ref.js';
import { kindOf } from './testing/results.js';

const SCAN = '0b9f3c1e-6a4d-4d8e-9c1a-2f6e8b7d5a30';

describe('ShelfBookRef', () => {
  it('designates a book by its scan and its position on the shelf', () => {
    const ref = ShelfBookRef.of({ scanRef: SCAN, position: 3 });

    expect({ scanRef: unwrap(ref).scanRef, position: unwrap(ref).position }).toStrictEqual({
      scanRef: SCAN,
      position: 3,
    });
  });

  it('reads a scan id written in capitals as the same id', () => {
    const ref = ShelfBookRef.of({ scanRef: SCAN.toUpperCase(), position: 0 });

    expect(unwrap(ref).scanRef).toBe(SCAN);
  });

  it.each([
    ['a scan id that is not a UUID', 'scan-1', 0],
    ['a negative position', SCAN, -1],
    ['a fractional position', SCAN, 1.5],
    ['a position that is not a number', SCAN, Number.NaN],
  ])('refuses %s', (_case, scanRef, position) => {
    const ref = ShelfBookRef.of({ scanRef, position });

    expect(kindOf(ref)).toBe('invalid-value');
  });

  it('equals another ref to the same book, and no other', () => {
    const ref = ShelfBookRef.of({ scanRef: SCAN, position: 2 });
    const same = ShelfBookRef.of({ scanRef: SCAN, position: 2 });
    const next = ShelfBookRef.of({ scanRef: SCAN, position: 3 });

    expect(unwrap(ref).equals(unwrap(same))).toBe(true);
    expect(unwrap(ref).equals(unwrap(next))).toBe(false);
  });
});
