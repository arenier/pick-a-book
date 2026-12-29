import { describe, expect, it } from 'vitest';

import { ReturnAddress } from './return-address.js';

describe('ReturnAddress', () => {
  it.each(['#/', '#/historique', '#/historique/3f0c?livre=2'])('keeps %s', (raw) => {
    expect(ReturnAddress.of(raw).value).toBe(raw);
  });

  it('keeps an address of 200 characters', () => {
    const raw = `#/${'a'.repeat(198)}`;

    expect(ReturnAddress.of(raw).value).toBe(raw);
  });

  // Whoever chooses where the browser lands after a sign-in chooses the page that follows it.
  it.each([
    ['another site', 'https://ailleurs.example/#/'],
    ['another site without its scheme', '//ailleurs.example'],
    ['another site after the hash', '#//ailleurs.example'],
    ['a path', '/historique'],
    ['a line break', '#/historique\r\nSet-Cookie: x=1'],
    ['a space', '#/a b'],
    ['a letter that no header carries', '#/été'],
    ['201 characters', `#/${'a'.repeat(199)}`],
    ['nothing', ''],
    ['an absent value', undefined],
  ])('falls back to the start page for %s', (_case, raw) => {
    expect(ReturnAddress.of(raw).value).toBe('#/');
  });
});
