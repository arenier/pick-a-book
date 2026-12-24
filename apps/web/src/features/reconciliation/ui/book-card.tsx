import { useMessages } from '@pick-a-book/shared-i18n';
import { Spinner } from '@pick-a-book/shared-ui';

import type { ComplementState } from '../model/book-card-state';
import type { BookDetails } from '../model/book-details';
import { EditionSection } from './edition-section';
import { GoogleBooksBlock } from './google-books-block';
import { WorkLine } from './work-line';

export interface BookCardProps {
  readonly details: BookDetails;
  /** What Google Books brings in place of a summary the BnF has not. */
  readonly complement?: ComplementState;
  /** The rest of an incomplete record is being asked again: a wait follows what is known. */
  readonly isCompleting?: boolean;
}

const NOT_NEEDED: ComplementState = { status: 'not_needed' };

/**
 * What the catalogue says of a confirmed book (specs/004-bibliographic-enrichment,
 * design-brief.md §3): the work and its summary first, the edition after its warning, the source
 * last. What the record does not say leaves no trace (FR-003).
 */
export function BookCard({
  details,
  complement = NOT_NEEDED,
  isCompleting = false,
}: BookCardProps) {
  return (
    <>
      <WorkLine details={details} />
      {details.summary === undefined ? null : <Summary summary={details.summary} />}
      <GoogleBooksBlock state={complement} />
      <EditionSection edition={details.edition} />
      {isCompleting ? <CardWait /> : <WhatIsMissing details={details} />}
      <Source details={details} />
    </>
  );
}

/** Why the card says so little: the rest could not be read, or the record holds nothing more. */
function WhatIsMissing({ details }: { readonly details: BookDetails }) {
  const { t } = useMessages('reconciliation');
  if (!details.isComplete) {
    return <p>{t('card.incomplete')}</p>;
  }

  return saysNothing(details) ? <p>{t('card.bare')}</p> : null;
}

/** The wait for the catalogue, announced politely (`loading-states.md`). */
export function CardWait() {
  const { t } = useMessages('reconciliation');

  return (
    <output className="flex items-center gap-2 text-muted-foreground">
      <Spinner />
      {t('card.loading')}
    </output>
  );
}

/** The summary as the catalogue holds it, whole; its cataloguing language is French. */
function Summary({ summary }: { readonly summary: NonNullable<BookDetails['summary']> }) {
  const { t } = useMessages('reconciliation');

  return (
    <div className="flex flex-col gap-1">
      <p lang="fr" className="whitespace-pre-line">
        {summary.text}
      </p>
      {summary.source === undefined ? null : (
        <p className="text-sm text-muted-foreground">
          {t('card.summarySource', { source: summary.source })}
        </p>
      )}
    </div>
  );
}

/** The catalogue, the day of its record, and the public record (FR-006). */
function Source({ details }: { readonly details: BookDetails }) {
  const { t } = useMessages('reconciliation');

  return (
    <div className="flex flex-col items-start text-sm text-muted-foreground">
      <p>
        {details.updatedOn === undefined
          ? t('card.source')
          : t('card.sourceUpdatedOn', { date: new Date(details.updatedOn) })}
      </p>
      <a
        href={details.recordUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center rounded-md underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {t('card.record')}
      </a>
    </div>
  );
}

function saysNothing(details: BookDetails): boolean {
  const { genre, language, originalLanguage, originalTitle, summary, edition } = details;

  return (
    [genre, language, originalLanguage, originalTitle, summary].every(
      (field) => field === undefined,
    ) && Object.keys(edition).length === 0
  );
}
