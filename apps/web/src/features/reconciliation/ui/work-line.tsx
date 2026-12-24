import { useMessages } from '@pick-a-book/shared-i18n';
import { BookTitle } from '@pick-a-book/shared-ui';

import type { BookDetails } from '../model/book-details';
import { GENRE_KEYS } from './genre-keys';

/** The genre, the language and, for a translation, what it was translated from: one line of text. */
export function WorkLine({ details }: { readonly details: BookDetails }) {
  const { t } = useMessages('reconciliation');
  const { genre, originalLanguage, originalTitle } = details;
  const language = useLanguagePhrase(details);
  const said = [genre === undefined ? undefined : t(GENRE_KEYS[genre]), language]
    .filter((part) => part !== undefined)
    .join(t('card.separator'));
  if (said === '' && originalTitle === undefined) {
    return null;
  }

  return (
    <p>
      {said}
      {originalTitle === undefined ? null : (
        <>
          {said === '' ? null : t('card.separator')}
          {t('card.originalTitle')}
          <span lang={originalLanguage}>
            <BookTitle>{originalTitle}</BookTitle>
          </span>
        </>
      )}
    </p>
  );
}

function useLanguagePhrase(details: BookDetails): string | undefined {
  const { t, language: spoken } = useMessages('reconciliation');
  // A code the browser has no name for is left out: a raw code says nothing to the reader.
  const names = new Intl.DisplayNames([spoken], { type: 'language', fallback: 'none' });
  const nameOf = (code: string | undefined) => (code === undefined ? undefined : names.of(code));
  const language = nameOf(details.language);
  const original =
    details.originalLanguage === details.language ? undefined : nameOf(details.originalLanguage);

  if (language === undefined) {
    return original === undefined ? undefined : t('card.originalLanguage', { original });
  }

  return original === undefined
    ? t('card.textIn', { language })
    : t('card.translatedText', { language, original });
}
