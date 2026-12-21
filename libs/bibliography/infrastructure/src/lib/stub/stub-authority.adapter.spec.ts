import { AuthorityId } from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { DURAS_AUTHORITY, StubAuthorityAdapter } from './stub-authority.adapter.js';

const authorities = new StubAuthorityAdapter();
const never = new AbortController().signal;

describe('StubAuthorityAdapter', () => {
  it('answers the rejected form of an author it knows', async () => {
    const forms = await authorities.rejectedForms(unwrap(AuthorityId.of(DURAS_AUTHORITY)), never);

    expect(unwrap(forms)).toStrictEqual(['Donnadieu, Marguerite']);
  });

  it('answers no rejected form for an author it does not know', async () => {
    const forms = await authorities.rejectedForms(unwrap(AuthorityId.of('ark:/12148/cb0')), never);

    expect(unwrap(forms)).toStrictEqual([]);
  });
});
