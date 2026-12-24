import { useMessages } from '@pick-a-book/shared-i18n';
import { Spinner } from '@pick-a-book/shared-ui';
import { useCallback, useState } from 'react';

import type { ComplementState } from '../model/book-card-state';
import type { BookComplement } from '../model/book-complement';
import poweredByGoogle from './powered-by-google.png';

/**
 * The summary Google Books gives when the BnF has none, apart from what the BnF says (FR-012). Its
 * search takes one discreet line, which leaves without a word when nothing comes (FR-015).
 */
export function GoogleBooksBlock({ state }: { readonly state: ComplementState }) {
  const { t } = useMessages('reconciliation');

  switch (state.status) {
    case 'searching': {
      return (
        <output className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          {t('google.searching')}
        </output>
      );
    }
    case 'found': {
      return <Found complement={state.complement} />;
    }
    case 'none':
    case 'not_needed': {
      return null;
    }
    default: {
      const unhandled: never = state;

      return unhandled;
    }
  }
}

/**
 * The cover sits beside the start of the summary, and above it once the text is enlarged: the
 * width is the block's, in `rem`. The logo is Google's file, unchanged, which its terms ask to show
 * beside the result; its grey letters need a light ground, in the dark theme too.
 */
function Found({ complement }: { readonly complement: BookComplement }) {
  const { t } = useMessages('reconciliation');

  return (
    <div className="@container flex flex-col gap-2 border-y border-border py-4">
      <div className="flow-root">
        {complement.coverUrl === undefined ? null : (
          <Cover key={complement.coverUrl} url={complement.coverUrl} />
        )}
        <p lang={complement.language} className="whitespace-pre-line">
          {complement.summary}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4">
        <img
          src={poweredByGoogle}
          alt={t('google.poweredBy')}
          width={62}
          height={30}
          className="box-content rounded-sm bg-white p-1"
        />
        <a
          href={complement.link}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center rounded-md underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {t('google.link')}
        </a>
      </div>
    </div>
  );
}

/** Loaded from Google by the browser, never relayed: that would be a copy (research.md §7). */
function Cover({ url }: { readonly url: string }) {
  const [isMissing, setIsMissing] = useState(false);
  const withdraw = useCallback(() => {
    setIsMissing(true);
  }, []);
  if (isMissing) {
    return null;
  }

  return (
    <img
      src={url}
      alt=""
      referrerPolicy="no-referrer"
      className="mb-2 w-20 rounded-sm @2xs:float-left @2xs:mr-3"
      onError={withdraw}
    />
  );
}
