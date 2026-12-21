import {
  BookAlreadyReconciled,
  BookReconciliation,
  type BookReconciliationRepositoryPort,
  type ReconciliationAttempt,
} from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';

const isDefinitive = (attempt: ReconciliationAttempt) => attempt.result.kind === 'judged';

/**
 * The repository in memory, for the specs of the use cases and the HTTP specs of `apps/api`. It
 * keeps the rule of the real adapter's partial unique index: one definitive attempt per book,
 * « non vérifié » ones never refused.
 */
export class InMemoryBookReconciliationRepository implements BookReconciliationRepositoryPort {
  private readonly saved: ReconciliationAttempt[] = [];

  /** Every attempt kept, in the order it was saved. */
  get attempts(): readonly ReconciliationAttempt[] {
    return this.saved;
  }

  async findByScan(scanRef: string): Promise<readonly BookReconciliation[]> {
    const ofScan = this.saved.filter((attempt) => attempt.bookRef.scanRef === scanRef);
    const positions = [...new Set(ofScan.map((attempt) => attempt.bookRef.position))].toSorted(
      (left, right) => left - right,
    );
    return positions.flatMap((position) => {
      const attempts = ofScan.filter((attempt) => attempt.bookRef.position === position);
      const first = attempts.at(0);
      return first === undefined
        ? []
        : [BookReconciliation.rebuild({ bookRef: first.bookRef, attempts })];
    });
  }

  async saveAttempt(attempt: ReconciliationAttempt): Promise<Result<void, BookAlreadyReconciled>> {
    const alreadyDefinitive = this.saved.some(
      (saved) => saved.bookRef.equals(attempt.bookRef) && isDefinitive(saved),
    );
    if (alreadyDefinitive && isDefinitive(attempt)) {
      return err(new BookAlreadyReconciled());
    }
    this.saved.push(attempt);
    return ok();
  }
}
