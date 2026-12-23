import { Controller, Get } from '@nestjs/common';
import { ShelfScanId } from '@pick-a-book/recognition-domain';
import { DrizzleShelfScanRepositoryAdapter } from '@pick-a-book/recognition-infrastructure';
import { unwrap } from '@pick-a-book/shared-result';
import { Pool } from 'pg';
import { describe, expect, it } from 'vitest';

import { aRunningApiWithTheFilter } from './testing/api-with-the-filter';

/** The value a failed query is asked with: it stands for the titles and authors a write carries. */
const ASKED = '0b9f3c1e-6a4d-4d8e-9c1a-2f6e8b7d5a30';

/** A repository whose database nobody answers for: port 1 refuses the connection. */
const unreachable = new DrizzleShelfScanRepositoryAdapter(
  new Pool({ connectionString: 'postgresql://nobody@127.0.0.1:1/none' }),
);

@Controller('boom')
class FailedQueryController {
  @Get('query')
  async query(): Promise<void> {
    await unreachable.get(unwrap(ShelfScanId.of(ASKED)));
  }
}

const { get, errorLinesAbout } = aRunningApiWithTheFilter(FailedQueryController);

// Drizzle writes the parameters of a failed query into its message, hence into its stack: titles,
// authors and whole records (sensitive-data.md).
describe('GlobalExceptionFilter, for a query the database failed', () => {
  it('logs the statement, the cause and the stack, never the values asked', async () => {
    const response = await get('/boom/query');

    expect(response.status).toBe(500);
    const [line] = errorLinesAbout('/boom/query');
    expect(line).toHaveProperty(
      'message',
      expect.stringMatching(/^Failed query: select .*\(ECONNREFUSED\)$/u),
    );
    expect(line).toHaveProperty('stack_trace', expect.stringMatching(/\n\s+at /u));
    expect(JSON.stringify(line)).not.toContain(ASKED);
  });
});
