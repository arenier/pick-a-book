import { describe, expect, it } from 'vitest';

import { plainTextOf } from './plain-text.js';

// The words are Google's, unchanged: only the markup goes (its terms forbid altering the content).
describe('plainTextOf', () => {
  it.each([
    ['a text with no markup', 'Un résumé.', 'Un résumé.'],
    ['bold and italics', 'Un <b>grand</b> <i>livre</i>.', 'Un grand livre.'],
    ['a line break', 'Un.<br/>Deux.<br>Trois.', 'Un.\nDeux.\nTrois.'],
    ['paragraphs', '<p>Un.</p>\n<p class="x">Deux.</p>', 'Un.\n\nDeux.'],
    ['list items', '<ul><li>Un</li><li>Deux</li></ul>', 'Un\nDeux'],
    ['blocks', '<div>Un</div><div>Deux</div>', 'Un\nDeux'],
    ['a sign that opens no tag', 'Si 3 < 5 et 7 > 2.', 'Si 3 < 5 et 7 > 2.'],
    ['named entities', 'L&apos;&quot;eau&quot; &amp; le sel&nbsp;!', 'L\'"eau" & le sel\u00A0!'],
    ['numbered entities', '&#233;t&#xE9;', 'été'],
    ['an escaped tag, which is text', '&lt;b&gt;', '<b>'],
    ['an escaped entity, decoded once', '&amp;lt;', '&lt;'],
    ['an entity it does not know', '&truc; &#99999999;', '&truc; &#99999999;'],
    ['an entity named like a property', '&constructor;', '&constructor;'],
  ])('reads %s', (_case, html, text) => {
    expect(plainTextOf(html)).toBe(text);
  });
});
