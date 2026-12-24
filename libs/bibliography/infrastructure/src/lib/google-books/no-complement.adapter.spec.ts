import { describe, expect, it } from 'vitest';

import { NoComplementAdapter } from './no-complement.adapter.js';

describe('NoComplementAdapter', () => {
  it('has no volume for any book', async () => {
    await expect(new NoComplementAdapter().find()).resolves.toStrictEqual({ ok: true, value: [] });
  });
});
