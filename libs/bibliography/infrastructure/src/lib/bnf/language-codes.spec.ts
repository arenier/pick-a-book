import { describe, expect, it } from 'vitest';

import { languageOf } from './language-codes.js';

describe('languageOf', () => {
  it.each([
    ['fre', 'fr'],
    ['eng', 'en'],
    ['ger', 'de'],
    ['chi', 'zh'],
  ])('translates the catalogue’s %s', (code, language) => {
    expect(languageOf(code)).toBe(language);
  });

  it.each(['mul', 'und', 'xxx', ''])('leaves out "%s"', (code) => {
    expect(languageOf(code)).toBeUndefined();
  });
});
