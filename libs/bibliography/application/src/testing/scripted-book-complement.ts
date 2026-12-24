import {
  ComplementUnavailable,
  type BookComplementPort,
  type CatalogRecord,
  type ComplementVolume,
} from '@pick-a-book/bibliography-domain';
import { err, type Result } from '@pick-a-book/shared-result';

import { aborted } from './aborted.js';

type Answer = Result<readonly ComplementVolume[], ComplementUnavailable>;

/**
 * A complement source that gives one answer to every search, or keeps silent until the caller
 * gives up — then fails, as the real one does. It keeps the records it was asked about.
 */
export class ScriptedBookComplement implements BookComplementPort {
  readonly asked: string[] = [];
  readonly signals: AbortSignal[] = [];

  constructor(private readonly answer: Answer | 'silence') {}

  async find(record: CatalogRecord, signal: AbortSignal): Promise<Answer> {
    this.asked.push(record.id.value);
    this.signals.push(signal);
    if (this.answer === 'silence') {
      await aborted(signal);
      return err(new ComplementUnavailable('unavailable'));
    }
    return this.answer;
  }
}
