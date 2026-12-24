import { useRef, useState } from 'react';

import type { BookCardState, BookDetailsAnswer, ComplementState } from '../model/book-card-state';
import type { BookComplement } from '../model/book-complement';
import type { BookDetails } from '../model/book-details';

/** What a card asks the API; injected by the specs, the real API client otherwise. */
export interface BookCardApi {
  readonly details: (scanId: string, position: number) => Promise<BookDetailsAnswer>;
  /** Never fails: no answer is no complement (FR-015). */
  readonly complement: (scanId: string, position: number) => Promise<BookComplement | undefined>;
}

export interface BookCardControls {
  readonly state: BookCardState;
  readonly open: () => void;
  readonly close: () => void;
}

/**
 * The card of one confirmed book. A complete record is asked once, then shown again as it is; an
 * incomplete one is asked again at each opening (FR-008). A record without a summary is shown at
 * once, and Google Books asked behind it, at each opening: nothing it says is kept (FR-011). An
 * answer that comes after the card was closed is dropped.
 */
export function useBookCard(api: BookCardApi, scanId: string, position: number): BookCardControls {
  const [state, setState] = useState<BookCardState>({ status: 'closed' });
  const known = useRef<BookDetails | null>(null);
  const latest = useRef(0);

  /** Shows a record, then what completes it, for as long as this opening is the current one. */
  const show = async (details: BookDetails, opening: number) => {
    if (!details.isComplete || details.summary !== undefined) {
      setState({ status: 'open', details, complement: { status: 'not_needed' } });
      return;
    }
    setState({ status: 'open', details, complement: { status: 'searching' } });
    const complement = await api.complement(scanId, position);
    if (opening === latest.current) {
      setState({ status: 'open', details, complement: settled(complement) });
    }
  };

  const ask = async (opening: number) => {
    setState({ status: 'loading', known: known.current ?? undefined });
    const answer = await api.details(scanId, position);
    if (opening !== latest.current) {
      return;
    }
    if (answer.status === 'answered') {
      known.current = answer.details;
    }
    // A failure takes back nothing already known: the card then says it is incomplete.
    if (known.current !== null) {
      await show(known.current, opening);
    } else if (answer.status === 'error') {
      setState({ status: 'failed', failure: answer.failure });
    }
  };

  const open = () => {
    latest.current += 1;
    void (known.current?.isComplete === true
      ? show(known.current, latest.current)
      : ask(latest.current));
  };

  const close = () => {
    latest.current += 1;
    setState({ status: 'closed' });
  };

  return { state, open, close };
}

const settled = (complement: BookComplement | undefined): ComplementState =>
  complement === undefined ? { status: 'none' } : { status: 'found', complement };
