/** The named entities worth reading in a summary; another one is left as it is written. */
const NAMED: ReadonlyMap<string, string> = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', '\u00A0'],
  ['hellip', '…'],
  ['laquo', '«'],
  ['raquo', '»'],
  ['lsquo', '‘'],
  ['rsquo', '’'],
  ['ldquo', '“'],
  ['rdquo', '”'],
  ['ndash', '–'],
  ['mdash', '—'],
]);

/**
 * The text of a summary Google Books formats in HTML, as plain text: its markup becomes line
 * breaks or goes, its words stay as they are. The screen shows it as text, so nothing in it is
 * ever interpreted.
 */
export function plainTextOf(html: string): string {
  return html
    .replaceAll(/<br\s*\/?>|<\/(?:li|div)>/giu, '\n')
    .replaceAll(/<\/p>\s*/giu, '\n\n')
    .replaceAll(/<\/?[a-z][^<>]*>/giu, '')
    .replaceAll(/&(?:#(?<decimal>\d+)|#x(?<hexadecimal>[\da-f]+)|(?<name>[a-z]+));/giu, decoded)
    .trim();
}

function decoded(entity: string, decimal?: string, hexadecimal?: string, name?: string): string {
  if (name !== undefined) {
    return NAMED.get(name) ?? entity;
  }
  const code = Number(decimal ?? `0x${hexadecimal}`);
  return code <= 0x10_ff_ff ? String.fromCodePoint(code) : entity;
}
