/**
 * The scan exists but its analysis did not complete (`pending` or `failed`): it has no detected
 * books to reconcile (contracts/reconciliation-api.md §1, 409 `SCAN_NOT_COMPLETED`). An error of
 * the orchestration: recognition knows no such failure, and need not (data-model.md).
 */
export class ShelfScanNotCompleted extends Error {
  readonly kind = 'shelf-scan-not-completed';

  constructor(id: string) {
    super(`Shelf scan not completed: ${id}`);
    this.name = 'ShelfScanNotCompleted';
  }
}
