/** « Varenne, Odile (1931-2004) », as a catalogue files it, said as on a spine: « Odile Varenne ». */
export function naturalName(filed: string): string {
  const [surname = '', firstNames = ''] = filed.replaceAll(/\([^)]*\)/gu, ' ').split(',');
  return `${firstNames.trim()} ${surname.trim()}`.trim();
}
