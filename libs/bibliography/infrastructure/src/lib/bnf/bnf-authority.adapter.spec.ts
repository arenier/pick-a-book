import { AuthorityId } from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { RECORDINGS, RecordedBnf } from '../testing/bnf-recordings.js';
import { causeOf } from '../testing/causes.js';
import { BnfAuthorityAdapter } from './bnf-authority.adapter.js';

const never = new AbortController().signal;
const ASWANY = unwrap(AuthorityId.of('14623756'));

describe('BnfAuthorityAdapter', () => {
  it('asks the authority record by its number', async () => {
    const bnf = new RecordedBnf();

    await new BnfAuthorityAdapter(bnf.fetch).rejectedForms(ASWANY, never);

    expect(bnf.requests.map((request) => request.url)).toStrictEqual([
      RECORDINGS['aswany-authority'],
    ]);
  });

  it('answers the rejected forms of the author', async () => {
    const authorities = new BnfAuthorityAdapter(new RecordedBnf().fetch);

    const forms = unwrap(await authorities.rejectedForms(ASWANY, never));

    expect(forms).toStrictEqual(['ʿAlāʾ al-Aswānī', 'Aswany, Alaa el-', 'Assouani, Alaa']);
  });

  it('asks an authority once, then answers from memory', async () => {
    const bnf = new RecordedBnf();
    const authorities = new BnfAuthorityAdapter(bnf.fetch);

    await authorities.rejectedForms(ASWANY, never);
    await authorities.rejectedForms(ASWANY, never);

    expect(bnf.requests).toHaveLength(1);
  });

  it('asks again an authority the catalogue failed', async () => {
    let calls = 0;
    const authorities = new BnfAuthorityAdapter(async () => {
      calls += 1;
      return new Response('', { status: 503 });
    });

    const first = await authorities.rejectedForms(ASWANY, never);
    await authorities.rejectedForms(ASWANY, never);

    expect([causeOf(first), calls]).toStrictEqual(['unavailable', 2]);
  });
});
