/**
 * What `i18next-cli status` does not check in the catalogs (ADR 0011), both invisible at runtime:
 *
 * - **plural forms**: a counted key must carry exactly the CLDR categories of its language. French
 *   has `many` (exact millions): without `_many`, i18next shows the raw key, with no fallback on
 *   `_other`.
 * - **placeholders**: a translation must use the same `{{…}}` as French, the source language. A
 *   renamed one leaves a hole in the sentence.
 * - **French typography**: a non-breaking space before « : ; ! ? » (a plain one lets the line
 *   break in front of the sign on a narrow screen), `’` rather than `'`, `…` rather than `...`.
 *
 * A key missing from a translation is left to `i18next-cli status`, which reports it already.
 */

type Catalogs = Readonly<Record<string, Readonly<Record<string, unknown>>>>;

/** French is the source language: its catalogs are what the others are compared with. */
const SOURCE_LANGUAGE = 'fr';

const PLURAL_SUFFIX = /_(?<category>zero|one|two|few|many|other)$/u;

/**
 * A plain space before « : ; ! ? », or no space at all; a straight apostrophe; three dots. A colon
 * between two digits (a time, `10:30`) passes; « ?! » passes too, as one sign. URLs are left out
 * before the check.
 */
const FRENCH_TYPOGRAPHY_BREACH =
  /(?: [:;!?])|(?:[^\s\u00A0\u202F\d]:)|(?:\d:(?!\d))|(?:(?:^|[^\s\u00A0\u202F!?])[;!?])|'|\.\.\./u;

/** What a placeholder or a URL stands for when typography is checked: a word. */
const PLACEHOLDER_STAND_IN = 'x';

/**
 * A URL, any case, up to the next space: its colons and slashes are not French punctuation. The
 * punctuation that closes the sentence after it is kept, so it is still checked.
 */
const URL_TEXT = /https?:\/\/\S*?(?<trailing>[).,;:!?»]*)(?=\s|$)/giu;

/** `{{name}}`, and `{{name, format}}` too: the name is what the call site passes. */
const PLACEHOLDER = /\{\{\s*(?<name>[^,}\s]+)[^}]*\}\}/gu;

interface Entry {
  /** The plural categories the key is written in; empty for a key that is not counted. */
  readonly forms: Set<string>;
  readonly placeholders: Set<string>;
}

export function catalogProblems(catalogs: Catalogs): string[] {
  const source = catalogs[SOURCE_LANGUAGE] ?? {};

  return Object.entries(catalogs).flatMap(([language, namespaces]) =>
    Object.entries(namespaces).flatMap(([namespace, catalog]) => {
      const where = `${language}/${namespace}`;
      const entries = entriesOf(catalog);
      const plurals = [...entries].flatMap(([key, entry]) =>
        pluralProblems(where, language, key, entry),
      );
      return language === SOURCE_LANGUAGE
        ? plurals.concat(typographyProblems(where, catalog))
        : plurals.concat(placeholderProblems(where, entries, entriesOf(source[namespace])));
    }),
  );
}

function placeholderProblems(
  where: string,
  entries: Map<string, Entry>,
  sourceEntries: Map<string, Entry>,
): string[] {
  return [...entries].flatMap(([key, entry]) => {
    const reference = sourceEntries.get(key);
    return reference === undefined || sameSet(entry.placeholders, reference.placeholders)
      ? []
      : [
          `${where}: "${key}" uses ${listed(entry.placeholders)} where French uses ${listed(reference.placeholders)}`,
        ];
  });
}

/** French only: the source language is the one written by hand, and English puts no space there. */
function typographyProblems(where: string, catalog: unknown): string[] {
  return leaves(catalog, '')
    .filter(([, text]) =>
      FRENCH_TYPOGRAPHY_BREACH.test(
        text
          .replace(PLACEHOLDER, PLACEHOLDER_STAND_IN)
          .replace(URL_TEXT, `${PLACEHOLDER_STAND_IN}$<trailing>`),
      ),
    )
    .map(([key, text]) => `${where}: "${key}" breaks French typography: ${JSON.stringify(text)}`);
}

function pluralProblems(where: string, language: string, key: string, entry: Entry): string[] {
  if (entry.forms.size === 0) {
    return [];
  }
  const required = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
  return [
    ...required
      .filter((category) => !entry.forms.has(category))
      .map((category) => `${where}: "${key}" lacks the plural form "${category}"`),
    ...[...entry.forms]
      .filter((form) => !required.some((category) => category === form))
      .map((form) => `${where}: "${key}" has the plural form "${form}", unknown to ${language}`),
  ];
}

/** Each key of a catalog, nested keys dotted as i18next reads them, plural forms folded into one. */
function entriesOf(catalog: unknown): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  for (const [path, text] of leaves(catalog, '')) {
    const category = PLURAL_SUFFIX.exec(path)?.groups?.['category'];
    const key = category === undefined ? path : path.replace(PLURAL_SUFFIX, '');
    const entry = entries.get(key) ?? { forms: new Set<string>(), placeholders: new Set<string>() };
    if (category !== undefined) {
      entry.forms.add(category);
    }
    for (const match of text.matchAll(PLACEHOLDER)) {
      const name = match.groups?.['name'];
      if (name !== undefined) {
        entry.placeholders.add(name);
      }
    }
    entries.set(key, entry);
  }
  return entries;
}

function leaves(node: unknown, prefix: string): [string, string][] {
  if (typeof node === 'string') {
    return [[prefix, node]];
  }
  if (typeof node !== 'object' || node === null) {
    return [];
  }
  return Object.entries(node).flatMap(([name, child]) =>
    leaves(child, prefix === '' ? name : `${prefix}.${name}`),
  );
}

function sameSet(left: Set<string>, right: Set<string>): boolean {
  return left.size === right.size && [...left].every((item) => right.has(item));
}

function listed(placeholders: Set<string>): string {
  return placeholders.size === 0
    ? 'no placeholder'
    : [...placeholders].map((name) => `{{${name}}}`).join(', ');
}
