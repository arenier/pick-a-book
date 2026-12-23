/**
 * The languages French publishers print or translate from most, from the catalogue's codes
 * (ISO 639-2, bibliographic) to the ones a browser names (BCP 47). A code missing here leaves the
 * language out.
 */
const LANGUAGES: ReadonlyMap<string, string> = new Map([
  ['ara', 'ar'],
  ['arm', 'hy'],
  ['baq', 'eu'],
  ['bre', 'br'],
  ['bul', 'bg'],
  ['cat', 'ca'],
  ['chi', 'zh'],
  ['cze', 'cs'],
  ['dan', 'da'],
  ['dut', 'nl'],
  ['eng', 'en'],
  ['est', 'et'],
  ['fin', 'fi'],
  ['fre', 'fr'],
  ['geo', 'ka'],
  ['ger', 'de'],
  ['gre', 'el'],
  ['grc', 'grc'],
  ['heb', 'he'],
  ['hin', 'hi'],
  ['hun', 'hu'],
  ['ice', 'is'],
  ['ind', 'id'],
  ['ita', 'it'],
  ['jpn', 'ja'],
  ['kor', 'ko'],
  ['lat', 'la'],
  ['lav', 'lv'],
  ['lit', 'lt'],
  ['nor', 'no'],
  ['oci', 'oc'],
  ['per', 'fa'],
  ['pol', 'pl'],
  ['por', 'pt'],
  ['rum', 'ro'],
  ['rus', 'ru'],
  ['slo', 'sk'],
  ['slv', 'sl'],
  ['spa', 'es'],
  ['srp', 'sr'],
  ['hrv', 'hr'],
  ['swe', 'sv'],
  ['tur', 'tr'],
  ['ukr', 'uk'],
  ['vie', 'vi'],
  ['yid', 'yi'],
]);

export function languageOf(code: string): string | undefined {
  return LANGUAGES.get(code);
}
