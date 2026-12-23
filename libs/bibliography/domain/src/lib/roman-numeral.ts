/** I to XXXIX, in the order a numeral is written: « ivx » is none. */
const ROMAN_NUMERAL = /^(x{0,3})(ix|iv|v?i{0,3})$/iu;

const UNITS = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix'];

/**
 * The value of a Roman numeral written with I, V and X, or `undefined`. L, C, D and M are left out:
 * no king nor volume goes that far, and « dix », « mi » or « cd » would be read as numbers.
 */
export function romanValue(word: string): number | undefined {
  const [, tens = '', units = ''] = ROMAN_NUMERAL.exec(word) ?? [];
  const value = tens.length * 10 + UNITS.indexOf(units.toLowerCase());
  return value === 0 ? undefined : value;
}
