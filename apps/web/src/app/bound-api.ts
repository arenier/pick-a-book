import { submitShelfPhoto } from '../features/photo-upload/api/scan-shelf-photo';
import type { PhotoUploadScreenProps } from '../features/photo-upload/ui/photo-upload-screen';
import { readBookComplement } from '../features/reconciliation/api/book-complement-api';
import { readBookDetails } from '../features/reconciliation/api/book-details-api';
import {
  readReconciliation,
  reconcileBooks,
} from '../features/reconciliation/api/reconciliation-api';
import type { ReconciledBookListProps } from '../features/reconciliation/ui/reconciled-book-list';
import {
  getShelfScan,
  listShelfScans,
  rescanShelfScan,
} from '../features/upload-history/api/history-api';
import type { UploadHistoryProps } from '../features/upload-history/ui/upload-history';

/** What each slice asks of the API, as its screens take it. */
export interface BoundApi {
  readonly upload: Required<Pick<PhotoUploadScreenProps, 'submit'>>;
  readonly history: Required<Pick<UploadHistoryProps, 'list' | 'load' | 'rescan'>>;
  readonly books: Required<Pick<ReconciledBookListProps, 'reconcile' | 'read' | 'cards'>>;
}

/**
 * The API of every slice, through one `fetch`: that is how the shell watches over the access
 * without any slice knowing of it (specs/005-authentication, research.md §9).
 */
export function boundApi(send: typeof fetch): BoundApi {
  const options = { fetch: send };

  return {
    upload: {
      submit: async (photo, onStored) => submitShelfPhoto(photo, { ...options, onStored }),
    },
    history: {
      list: async (request) => listShelfScans(request, options),
      load: async (id) => getShelfScan(id, options),
      rescan: async (id) => rescanShelfScan(id, options),
    },
    books: {
      reconcile: async (scanId) => reconcileBooks(scanId, options),
      read: async (scanId) => readReconciliation(scanId, options),
      cards: {
        details: async (scanId, position) => readBookDetails(scanId, position, options),
        complement: async (scanId, position) => readBookComplement(scanId, position, options),
      },
    },
  };
}
