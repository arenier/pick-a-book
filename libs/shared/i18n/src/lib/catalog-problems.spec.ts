import { describe, expect, it } from 'vitest';

import { catalogProblems } from './catalog-problems';

// What `i18next-cli status` does not check (ADR 0011): plural forms against the CLDR rules of each
// language, and placeholders kept identical from French to its translations.
describe('catalogProblems, on plural forms', () => {
  it('finds nothing in catalogs that agree', () => {
    expect(
      catalogProblems({
        fr: {
          shelf: {
            count_one: '{{count}} livre',
            count_many: '{{count}} de livres',
            count_other: '{{count}} livres',
          },
        },
        en: { shelf: { count_one: '{{count}} book', count_other: '{{count}} books' } },
      }),
    ).toStrictEqual([]);
  });

  // French puts exact millions under `many`: without that form, i18next shows the raw key.
  it('reports a French plural without its many form', () => {
    expect(
      catalogProblems({
        fr: { shelf: { count_one: '{{count}} livre', count_other: '{{count}} livres' } },
        en: { shelf: { count_one: '{{count}} book', count_other: '{{count}} books' } },
      }),
    ).toStrictEqual(['fr/shelf: "count" lacks the plural form "many"']);
  });

  it('reports a plural form the language does not have', () => {
    expect(
      catalogProblems({
        fr: {
          shelf: {
            count_one: '{{count}} livre',
            count_many: '{{count}} de livres',
            count_other: '{{count}} livres',
          },
        },
        en: {
          shelf: {
            count_one: '{{count}} book',
            count_many: '{{count}} books',
            count_other: '{{count}} books',
          },
        },
      }),
    ).toStrictEqual(['en/shelf: "count" has the plural form "many", unknown to en']);
  });
});

describe('catalogProblems, on placeholders', () => {
  it('reports a placeholder a translation renames', () => {
    expect(
      catalogProblems({
        fr: { upload: { failure: { type: 'Format {{format}} refusé' } } },
        en: { upload: { failure: { type: 'Unsupported format: {{fromat}}' } } },
      }),
    ).toStrictEqual(['en/upload: "failure.type" uses {{fromat}} where French uses {{format}}']);
  });

  it('reads a placeholder that carries a format', () => {
    expect(
      catalogProblems({
        fr: { shelf: { size: '{{size, number}} Mo' } },
        en: { shelf: { size: '{{size, number}} MB' } },
      }),
    ).toStrictEqual([]);
  });

  it('leaves a key missing from a translation to i18next-cli status', () => {
    expect(
      catalogProblems({
        fr: { shelf: { title: 'Étagère', size: '{{size}} Mo' } },
        en: { shelf: { title: 'Shelf' } },
      }),
    ).toStrictEqual([]);
  });
});

// French typography (.claude/rules/frontend/i18n.md): a non-breaking space before « : ; ! ? »,
// the curly apostrophe, the ellipsis character. A plain space before a colon breaks the line in
// front of it on a narrow screen. Only French is checked: English puts no space there.
describe('catalogProblems, on French typography', () => {
  it('finds nothing in a catalog that follows it', () => {
    expect(
      catalogProblems({
        fr: {
          shelf: {
            refused: 'Photo refusée\u00A0: réessayez.',
            question: 'Relancer l’analyse\u202F?',
            loading: 'Chargement…',
            time: 'Envoyé à 10:30\u00A0!',
            doubled: 'Encore\u202F?!',
            link: 'Voir https://exemple.fr:8080/aide\u00A0!',
            shouted: 'Voir HTTPS://exemple.fr/aide\u00A0!',
          },
        },
      }),
    ).toStrictEqual([]);
  });

  it('leaves the inside of a placeholder alone', () => {
    expect(
      catalogProblems({
        fr: { history: { sentAt: '{{date, datetime(dateStyle: medium; timeStyle: short)}}' } },
      }),
    ).toStrictEqual([]);
  });

  it('does not check English', () => {
    expect(
      catalogProblems({
        fr: { shelf: { message: 'Photo refusée\u00A0: réessayez.' } },
        en: { shelf: { message: 'Photo refused: try again.' } },
      }),
    ).toStrictEqual([]);
  });
});

describe('catalogProblems, on breaches of French typography', () => {
  it.each([
    ['a plain space before a colon', 'Photo refusée : réessayez.'],
    ['a plain space before a question mark', 'Relancer ?'],
    ['no space before an exclamation mark', 'Terminé!'],
    ['a straight apostrophe', "Relancer l'analyse"],
    ['three dots for an ellipsis', 'Chargement...'],
    ['no space before a colon', 'Note: réessayez.'],
    ['a colon glued on both sides', 'Attention:réessayez.'],
    ['no space before an exclamation mark after a URL', 'Voir (https://exemple.fr/aide)!'],
    ['a colon glued after a digit', 'Étape 3: réessayez.'],
    ['no space before an exclamation mark after a digit', 'Encore 2!'],
    ['no space before a question mark after a parenthesis', 'Relancer (vraiment)?'],
    ['no space between a placeholder and an exclamation mark', '{{count}}!'],
  ])('reports %s', (_case, text) => {
    expect(catalogProblems({ fr: { shelf: { message: text } } })).toStrictEqual([
      `fr/shelf: "message" breaks French typography: ${JSON.stringify(text)}`,
    ]);
  });
});
