import type { DetectedBook, ShelfScannerPort } from '@pick-a-book/recognition-domain';
import { ok } from '@pick-a-book/shared-result';

/** A promise and the way to settle it, from outside — a gate that a test opens when it wants. */
function aGate() {
  const resolvers: (() => void)[] = [];
  const opened = new Promise<void>((resolve) => {
    resolvers.push(resolve);
  });

  return {
    opened,
    open: () => {
      resolvers.forEach((resolve) => {
        resolve();
      });
    },
  };
}

/** A scanner that holds its answer until told: an analysis that is still running. */
export function aSlowScanner() {
  const started = aGate();
  const released = aGate();
  const scanner: ShelfScannerPort = {
    scan: async () => {
      started.open();
      await released.opened;
      return ok<DetectedBook[]>([]);
    },
  };

  return { scanner, hasStarted: started.opened, release: released.open };
}
