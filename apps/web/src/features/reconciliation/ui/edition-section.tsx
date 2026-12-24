import { useMessages } from '@pick-a-book/shared-i18n';
import { DescriptionItem, DescriptionList } from '@pick-a-book/shared-ui';

import type { EditionDetails } from '../model/book-details';

/**
 * What holds for the reference edition, after the warning that the book on the shelf may be
 * another one (FR-004). A pair the record does not give is not there; without any, no section.
 */
export function EditionSection({ edition }: { readonly edition: EditionDetails }) {
  const { t } = useMessages('reconciliation');
  const pairs = usePairs(edition).filter(({ value }) => value !== undefined);
  if (pairs.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="font-medium">{t('edition.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('edition.warning')}</p>
      </div>
      <DescriptionList>
        {pairs.map(({ label, value }) => (
          <DescriptionItem key={label} label={label}>
            {value}
          </DescriptionItem>
        ))}
      </DescriptionList>
    </div>
  );
}

interface Pair {
  readonly label: string;
  readonly value: string | undefined;
}

function usePairs(edition: EditionDetails): readonly Pair[] {
  const { t } = useMessages('reconciliation');
  const { publisher, year, pages, format, collection, isbn } = edition;
  const price = usePrintedPrice(edition.price);
  const listed = (...parts: readonly (string | undefined)[]): string | undefined => {
    const known = parts.filter((part) => part !== undefined);

    return known.length === 0 ? undefined : known.join(t('edition.listSeparator'));
  };

  return [
    {
      label: publisher === undefined ? t('edition.year') : t('edition.publisher'),
      value: listed(publisher, year?.toString()),
    },
    {
      label: t('edition.format'),
      value: listed(pages === undefined ? undefined : t('edition.pages', { count: pages }), format),
    },
    { label: t('edition.collection'), value: listed(collection?.name, collection?.number) },
    { label: t('edition.price'), value: price },
    { label: t('edition.isbn'), value: isbn },
  ];
}

/** The price as it was printed: francs stay francs, never converted (FR-005). */
function usePrintedPrice(price: EditionDetails['price']): string | undefined {
  const { t } = useMessages('reconciliation');
  if (price === undefined) {
    return undefined;
  }

  return price.currency === 'EUR'
    ? t('edition.euros', { amount: price.amount })
    : t('edition.francs', { amount: price.amount });
}
