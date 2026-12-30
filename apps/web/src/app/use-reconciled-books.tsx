import { useMemo } from 'react';

import type { SucceededScan } from '../features/photo-upload/model/upload-state';
import { ReconciledBookList } from '../features/reconciliation/ui/reconciled-book-list';
import type { RenderBooks } from '../features/upload-history/ui/detail/loaded-entry';
import type { BoundApi } from './bound-api';

/**
 * The books of a photo, reconciled against the catalogue (specs/003-bibliographic-reconciliation):
 * no slice imports another, so the shell hands them to the upload screen and to the detail of an
 * upload.
 */
export function useReconciledBooks(api: BoundApi['books']) {
  return useMemo(
    () => ({
      afterScan: ({ scanId, books }: SucceededScan) => (
        <ReconciledBookList scanId={scanId} books={books} mode="after-scan" {...api} />
      ),
      // What was kept is read first. That covers an analysis run again from the detail too: its
      // books were never searched, so they are reconciled right after the read.
      onOpen: (({ id, books }) => (
        <ReconciledBookList scanId={id} books={books} mode="on-open" {...api} />
      )) satisfies RenderBooks,
    }),
    [api],
  );
}
