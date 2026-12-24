import { createI18n, I18nProvider } from '@pick-a-book/shared-i18n';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { resources } from '../../../i18n/resources';
import type { BookDetails } from '../model/book-details';
import { BARE_DETAILS, FULL_DETAILS } from '../testing/book-details';
import { BookCard } from './book-card';

/** The lines of the card, in reading order. */
const linesOf = (details: BookDetails) => {
  const { container } = render(<BookCard details={details} />);
  return [...container.querySelectorAll('h2, p, dt, dd, a')].map((line) => line.textContent);
};

describe('BookCard, for a record that says everything', () => {
  it('tells the work first, then the edition after its warning, then the source', () => {
    expect(linesOf(FULL_DETAILS)).toStrictEqual([
      'Romans et fiction romanesque · Texte en français (langue d’origine\u00A0: anglais) · Titre d’origine\u00A0: An Invented Title',
      'Un résumé inventé.',
      'Résumé\u00A0: Electre',
      'Édition de référence',
      'Le livre de l’étagère peut être d’une autre édition\u00A0: son prix, son format et son nombre de pages peuvent différer.',
      'Éditeur',
      'Éditeur inventé, 2010',
      'Format',
      '272 pages, 20 cm',
      'Collection',
      'Collection inventée, 12',
      'Prix neuf à la parution',
      '14,95\u00A0€',
      'ISBN',
      '9782000000006',
      'Source\u00A0: catalogue général de la BnF, notice mise à jour le 11 octobre 2021.',
      'Voir la notice de la BnF (nouvel onglet)',
    ]);
  });
});

describe('BookCard, for what a reader does with it', () => {
  it('links to the public record', () => {
    render(<BookCard details={FULL_DETAILS} />);

    const link = screen.getByRole('link', { name: 'Voir la notice de la BnF (nouvel onglet)' });
    expect(link.getAttribute('href')).toBe(FULL_DETAILS.recordUrl);
    expect(link.getAttribute('target')).toBe('_blank');
  });

  // A screen reader would otherwise read them with the voice of the interface.
  it('says the language of the original title and of the summary', () => {
    render(<BookCard details={FULL_DETAILS} />);

    expect(screen.getByText('An Invented Title').closest('[lang]')?.getAttribute('lang')).toBe(
      'en',
    );
    expect(screen.getByText('Un résumé inventé.').getAttribute('lang')).toBe('fr');
  });

  it('names the languages in the language of the interface', async () => {
    const english = await createI18n(resources, { language: 'en', strict: true });

    render(
      <I18nProvider i18n={english}>
        <BookCard details={FULL_DETAILS} />
      </I18nProvider>,
    );

    expect(screen.getByText(/Text in French \(original language: English\)/u)).not.toBeNull();
    expect(screen.getByText('€14.95')).not.toBeNull();
  });
});

// FR-003: what the record does not say leaves neither a label nor a gap.
describe('BookCard, for a record that says less', () => {
  const SOURCE = [
    'Source\u00A0: catalogue général de la BnF.',
    'Voir la notice de la BnF (nouvel onglet)',
  ];

  it.each([
    ['a genre alone', { genre: '805' }, 'Bandes dessinées'],
    ['a language alone', { language: 'fr' }, 'Texte en français'],
    ['an original language alone', { originalLanguage: 'en' }, 'Langue d’origine\u00A0: anglais'],
    [
      'a text in its first language',
      { language: 'fr', originalLanguage: 'fr' },
      'Texte en français',
    ],
  ] as const)('shows %s, and no empty label', (_case, fields, line) => {
    expect(linesOf({ ...BARE_DETAILS, ...fields })).toStrictEqual([line, ...SOURCE]);
  });

  it('never shows the raw code of a language that has no name', () => {
    const details = { ...BARE_DETAILS, genre: '805', language: 'xyz' } as const;

    expect(linesOf(details)).toStrictEqual(['Bandes dessinées', ...SOURCE]);
  });

  it('shows a summary with no source as it is', () => {
    expect(linesOf({ ...BARE_DETAILS, summary: { text: 'Un résumé.' } })).toStrictEqual([
      'Un résumé.',
      ...SOURCE,
    ]);
  });

  it('says so when the record holds nothing but the title', () => {
    expect(linesOf(BARE_DETAILS)).toStrictEqual([
      'La notice de la BnF n’en dit pas plus sur ce livre.',
      ...SOURCE,
    ]);
  });
});

const INCOMPLETE: BookDetails = {
  ...BARE_DETAILS,
  isComplete: false,
  edition: { publisher: 'Gallimard' },
};

describe('BookCard, for a record the BnF did not complete', () => {
  it('shows what is known, and says the rest will be asked again, without an alert', () => {
    render(<BookCard details={INCOMPLETE} />);

    expect(screen.getByText('Gallimard')).not.toBeNull();
    expect(
      screen.getByText(
        'Cette fiche est incomplète : le reste de la notice n’a pas pu être consulté. Il sera redemandé à la prochaine ouverture.',
      ),
    ).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps what is known on screen, the wait after it, while it is asked again', () => {
    render(<BookCard details={INCOMPLETE} isCompleting />);

    expect(screen.getByRole('status').textContent).toBe('Consultation de la notice…');
    expect(screen.getByText('Gallimard')).not.toBeNull();
    expect(screen.queryByText(/incomplète/u)).toBeNull();
  });
});
