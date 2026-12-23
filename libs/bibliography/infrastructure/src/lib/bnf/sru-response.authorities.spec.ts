import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { recorded, withoutRecords } from '../testing/bnf-recordings.js';
import { causeOf } from '../testing/causes.js';
import { readAuthorityResponse } from './sru-response.js';

describe('readAuthorityResponse', () => {
  it('refuses a diagnostic', async () => {
    const result = readAuthorityResponse(await recorded('empty-term-diagnostic'));

    expect(causeOf(result)).toBe('invalid_response');
  });

  it('refuses an answer that announces the record and does not hold it', async () => {
    const xml = withoutRecords(await recorded('aswany-authority'));

    expect(causeOf(readAuthorityResponse(xml))).toBe('invalid_response');
  });

  it('reads the rejected forms of an authority record', async () => {
    const result = readAuthorityResponse(await recorded('aswany-authority'));

    expect(unwrap(result)).toContain('Aswany, Alaa el-');
  });

  it('refuses an answer that is not an SRU response', () => {
    const result = readAuthorityResponse('<html/>');

    expect(causeOf(result)).toBe('invalid_response');
  });
});
