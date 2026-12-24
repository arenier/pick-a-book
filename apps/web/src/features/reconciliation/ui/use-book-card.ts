import { useRef, useState } from 'react';

import type { BookCardState, BookDetailsAnswer } from '../model/book-card-state';
import type { BookDetails } from '../model/book-details';

/** Asks the API for the card of a book; injected by the specs, the real API client otherwise. */
export type LoadBookDetails = (scanId: string, position: number) => Promise<BookDetailsAnswer>;

export interface BookCardControls {
  readonly state: BookCardState;
  readonly open: () => void;
  readonly close: () => void;
}

/**
 * The card of one confirmed book. A complete record is asked once, then shown again as it is; an
 * incomplete one is asked again at each opening (FR-008). An answer that comes after the card was
 * closed is dropped.
 */
export function useBookCard(load: () => Promise<BookDetailsAnswer>): BookCardControls {
  const [state, setState] = useState<BookCardState>({ status: 'closed' });
  const known = useRef<BookDetails | null>(null);
  const latest = useRef(0);

  const ask = async () => {
    latest.current += 1;
    const asked = latest.current;
    setState({ status: 'loading', known: known.current ?? undefined });
    const answer = await load();
    if (asked !== latest.current) {
      return;
    }
    if (answer.status === 'answered') {
      known.current = answer.details;
    }
    setState(settledStateOf(answer, known.current));
  };

  const open = () => {
    if (known.current?.isComplete === true) {
      setState({ status: 'open', details: known.current });
    } else {
      void ask();
    }
  };

  const close = () => {
    latest.current += 1;
    setState({ status: 'closed' });
  };

  return { state, open, close };
}

/** A failure takes back nothing already known: the card then says it is incomplete. */
function settledStateOf(answer: BookDetailsAnswer, known: BookDetails | null): BookCardState {
  if (known !== null) {
    return { status: 'open', details: known };
  }

  return answer.status === 'answered'
    ? { status: 'open', details: answer.details }
    : { status: 'failed', failure: answer.failure };
}
