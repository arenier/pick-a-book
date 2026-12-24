/** The requests to the catalogue at once: polite to a public service (ADR 0014). */
export const MAX_CATALOG_REQUESTS = 4;

/**
 * The requests that may run at once, whoever launches them: the runs of one instance share it, so
 * that two shelves reconciled together still ask the catalogue `size` requests at most.
 */
export class RequestSlots {
  private inUse = 0;
  private waiting: (() => void)[] = [];

  constructor(private readonly size: number) {}

  /** A slot, in the order asked, or `false` once `signal` aborts: the caller waits no more. */
  async acquire(signal: AbortSignal): Promise<boolean> {
    if (signal.aborted) {
      return false;
    }
    if (this.inUse < this.size) {
      this.inUse += 1;
      return true;
    }
    return new Promise<boolean>((resolve) => {
      const giveUp = () => {
        this.waiting = this.waiting.filter((waiting) => waiting !== grant);
        resolve(false);
      };
      const grant = () => {
        signal.removeEventListener('abort', giveUp);
        resolve(true);
      };
      this.waiting.push(grant);
      signal.addEventListener('abort', giveUp, { once: true });
    });
  }

  /** Hands the slot to the next caller waiting, or frees it. */
  release(): void {
    const next = this.waiting.shift();
    if (next === undefined) {
      this.inUse -= 1;
    } else {
      next();
    }
  }
}
