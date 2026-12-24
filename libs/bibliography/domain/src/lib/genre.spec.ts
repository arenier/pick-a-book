import { describe, expect, it } from 'vitest';

import { isGenre } from './genre.js';

describe('isGenre', () => {
  it.each(['000', '803', '805', '809', '944'])('knows %s, a code of the official table', (code) => {
    expect(isGenre(code)).toBe(true);
  });

  // Codes of an older classification, which that table does not label (research.md §5).
  it.each(['823', '83', '83 ', ''])('does not know "%s"', (code) => {
    expect(isGenre(code)).toBe(false);
  });
});
