import { describe, expect, it } from 'vitest';

import { ShelfBookRef } from './shelf-book-ref.js';

const SCAN = '0b9f3c1e-6a4d-4d8e-9c1a-2f6e8b7d5a30';

describe('ShelfBookRef', () => {
  it('designates a book by its scan and its position on the shelf', () => {
    const ref = ShelfBookRef.of({ scanRef: SCAN, position: 3 });

    expect(ref.ok && { scanRef: ref.value.scanRef, position: ref.value.position }).toStrictEqual({
      scanRef: SCAN,
      position: 3,
    });
  });

  it('reads a scan id written in capitals as the same id', () => {
    const ref = ShelfBookRef.of({ scanRef: SCAN.toUpperCase(), position: 0 });

    expect(ref.ok && ref.value.scanRef).toBe(SCAN);
  });

  it.each([
    ['a scan id that is not a UUID', 'scan-1', 0],
    ['a negative position', SCAN, -1],
    ['a fractional position', SCAN, 1.5],
    ['a position that is not a number', SCAN, Number.NaN],
  ])('refuses %s', (_case, scanRef, position) => {
    const ref = ShelfBookRef.of({ scanRef, position });

    expect(ref.ok || ref.error.kind).toBe('invalid-value');
  });

  it('equals another ref to the same book, and no other', () => {
    const ref = ShelfBookRef.of({ scanRef: SCAN, position: 2 });
    const same = ShelfBookRef.of({ scanRef: SCAN, position: 2 });
    const next = ShelfBookRef.of({ scanRef: SCAN, position: 3 });

    expect(ref.ok && same.ok && ref.value.equals(same.value)).toBe(true);
    expect(ref.ok && next.ok && ref.value.equals(next.value)).toBe(false);
  });
});
