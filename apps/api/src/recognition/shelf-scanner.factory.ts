import type { ShelfScannerPort } from '@pick-a-book/recognition-domain';
import {
  GeminiShelfScannerAdapter,
  QwenShelfScannerAdapter,
  StubShelfScannerAdapter,
} from '@pick-a-book/recognition-infrastructure';

import type { ShelfScannerConfiguration } from '../config/shelf-scanner';

/**
 * Turns the validated configuration into the adapter that answers scans.
 *
 * Lives in the composition root, the only place allowed to know
 * `recognition-infrastructure` (ADR 0002). The use case never sees any of this: it is handed
 * a `ShelfScannerPort` and cannot tell which provider is behind it.
 *
 * The `switch` is exhaustive: a provider left out fails the build rather than fall back to the
 * stub, which would answer invented books.
 */
export function createShelfScanner(configuration: ShelfScannerConfiguration): ShelfScannerPort {
  switch (configuration.provider) {
    case 'gemini': {
      return new GeminiShelfScannerAdapter({ apiKey: configuration.apiKey });
    }
    case 'qwen': {
      return new QwenShelfScannerAdapter({ apiKey: configuration.apiKey });
    }
    case 'stub': {
      return new StubShelfScannerAdapter();
    }
    default: {
      // Reached only when a provider was added without a case above: the assignment to `never` is
      // what fails the build, not a runtime check.
      const unhandled: never = configuration;

      return unhandled;
    }
  }
}
