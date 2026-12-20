import { describe, expect, it } from 'vitest';

import { CASCADE_STEPS, isCascadeStep } from './cascade-step.js';

describe('CascadeStep', () => {
  it('runs from the narrowest query to the widest', () => {
    expect(CASCADE_STEPS).toStrictEqual([
      'title_and_author',
      'author_only',
      'title_only',
      'segment',
    ]);
  });

  it.each(CASCADE_STEPS)('reads %s back from storage', (stored) => {
    expect(isCascadeStep(stored)).toBe(true);
  });

  it.each([
    ['an unknown step', 'isbn'],
    ['no value', null],
    ['a number', 1],
  ])('refuses %s', (_case, stored) => {
    expect(isCascadeStep(stored)).toBe(false);
  });
});
