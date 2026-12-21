import { useEffect, useRef, useState } from 'react';

import type { ReconciliationAnswer, ReconciliationState } from '../model/reconciliation-state';

/** Asks the API about the books of a scan; injected by the specs, the real API client otherwise. */
export type AskReconciliation = (scanId: string) => Promise<ReconciliationAnswer>;

/**
 * When the list comes up: right after an analysis, every book is still to search; on opening an
 * upload, what was kept is read first, and only the books never searched are sent to the
 * catalogue (specs/003-bibliographic-reconciliation FR-024).
 */
export type ReconciliationMode = 'after-scan' | 'on-open';

export interface ReconciliationRequest {
  readonly scanId: string;
  readonly mode: ReconciliationMode;
  readonly reconcile: AskReconciliation;
  readonly read: AskReconciliation;
}

/**
 * Where the reconciliation of a scan stands. One request per scan and per mode: the catalogue is
 * a shared, rate-limited service, and an answer for a scan the screen has left is dropped.
 */
export function useReconciliation(request: ReconciliationRequest): ReconciliationState {
  const { scanId, mode, reconcile, read } = request;
  const [state, setState] = useState<ReconciliationState>({ status: 'checking' });
  const latest = useRef(0);

  // Once per scan and mode, not once per run of the effect: in development React runs it twice,
  // and a second POST would reach the catalogue for nothing.
  const startedFor = useRef<ReconciliationRequest | null>(null);
  useEffect(() => {
    const started = startedFor.current;
    if (
      started?.scanId === scanId &&
      started.mode === mode &&
      started.reconcile === reconcile &&
      started.read === read
    ) {
      return;
    }
    startedFor.current = { scanId, mode, reconcile, read };
    latest.current += 1;
    const asked = latest.current;
    setState({ status: 'checking' });

    const settle = async () => {
      const answer = await answerFor({ scanId, mode, reconcile, read });
      if (asked === latest.current) {
        setState(stateOf(answer));
      }
    };
    void settle();
  }, [scanId, mode, reconcile, read]);

  return state;
}

async function answerFor({ scanId, mode, reconcile, read }: ReconciliationRequest) {
  switch (mode) {
    case 'after-scan': {
      return reconcile(scanId);
    }
    case 'on-open': {
      const kept = await read(scanId);
      const neverSearched =
        kept.status === 'answered' && kept.books.some((book) => book.status === 'pending');

      return neverSearched ? reconcile(scanId) : kept;
    }
    default: {
      const unhandled: never = mode;

      return unhandled;
    }
  }
}

function stateOf(answer: ReconciliationAnswer): ReconciliationState {
  switch (answer.status) {
    case 'answered': {
      return { status: 'ready', books: answer.books };
    }
    case 'error': {
      return { status: 'failed', failure: answer.failure };
    }
    default: {
      const unhandled: never = answer;

      return unhandled;
    }
  }
}
