import { describe, expect, it } from 'vitest';

import { aRecord } from './testing/a-record.js';
import { titleScore } from './title-forms.js';

describe('titleScore', () => {
  it('reads the title proper of a record that carries its statement of responsibility', () => {
    expect(titleScore('La Peste', aRecord({ title: 'La peste / Albert Camus' }))).toBe(1);
  });

  it('forgives a letter missing from the reading', () => {
    expect(titleScore('La Pest', aRecord({ title: 'La peste' }))).toBeGreaterThanOrEqual(0.85);
  });

  it('matches a reading that dropped the initial article', () => {
    expect(titleScore('Cuisine évasion', aRecord({ title: 'La Cuisine évasion' }))).toBe(1);
  });

  it('matches a reading that dropped an elided article', () => {
    expect(titleScore('Amant', aRecord({ title: "L'Amant" }))).toBe(1);
  });

  it('cuts the record title before its subtitle', () => {
    expect(
      titleScore('Exercices de style', aRecord({ title: 'Exercices de style : nouvelle édition' })),
    ).toBe(1);
  });

  it('compares with the title and its complement together', () => {
    expect(
      titleScore(
        'Le Mystère des pavots blancs',
        aRecord({ title: 'Le mystère', titleComplement: 'des pavots blancs' }),
      ),
    ).toBe(1);
  });

  it('keeps an article that is the whole title', () => {
    expect(titleScore('Les', aRecord({ title: 'Les' }))).toBe(1);
  });
});

describe('titleScore, two titles or one misread', () => {
  it.each([
    ['La Peste', "L'Étranger"],
    ['Les Choses', 'La Place'],
    ['17 lunes', '18 lunes'],
    ['Louis XVII', 'Louis XVI'],
    ['Les Bourbons, de Henri IV à Louis XIV', 'Les Bourbons, de Henri IV à Louis XVI'],
    ['Histoire de France XIX', 'Histoire de France XX'],
    ['La France au XIXe siècle', 'La France au XXe siècle'],
    ['La France au XIXᵉ siècle', 'La France au XXᵉ siècle'],
  ])('tells « %s » from « %s »', (read, recorded) => {
    expect(titleScore(read, aRecord({ title: recorded }))).toBeLessThan(0.85);
  });

  it.each([
    ['La Nuit dernière au XVᵉ siècle', 'La nuit dernière au XVe siècle'],
    ['La Nuit dernière au XVe siècle', 'La nuit dernière au XVème siècle'],
    ['La Nuit dernière au XVᵉ siècle', 'La nuit dernière au 15e siècle'],
    ['Rome au VIᵉ siècle', 'Rome au VIe siècle'],
    ['La Vie devant soi', 'La vie devant soi'],
    ['La Vie mode d’emploi', 'La vue mode d’emploi'],
  ])('reads one century, or one word, in « %s » and « %s »', (read, recorded) => {
    expect(titleScore(read, aRecord({ title: recorded }))).toBeGreaterThanOrEqual(0.85);
  });

  // Only the numerals of I, V and X: « dix », « mi » or « cd » are words before they are numbers.
  it.each([
    ['Dis petits nègres', 'Dix petits nègres'],
    ['Paris à mi-chemin', 'Paris à my-chemin'],
  ])('forgives a letter misread in « %s », which holds no numeral', (read, recorded) => {
    expect(titleScore(read, aRecord({ title: recorded }))).toBeGreaterThanOrEqual(0.85);
  });
});
