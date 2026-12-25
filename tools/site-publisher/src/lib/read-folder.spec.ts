import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readFolder } from './read-folder.js';

describe('readFolder', () => {
  let folder = '';

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'site-'));
  });

  afterEach(async () => {
    await rm(folder, { recursive: true });
  });

  it('reads every file, by its path on the site', async () => {
    await mkdir(path.join(folder, 'assets'));
    await writeFile(path.join(folder, 'index.html'), 'the page');
    await writeFile(path.join(folder, 'assets', 'index-abc.js'), 'the script');

    const files = await readFolder(folder);

    expect(
      Object.fromEntries([...files].map(([name, bytes]) => [name, bytes.toString('utf8')])),
    ).toStrictEqual({
      '/index.html': 'the page',
      '/assets/index-abc.js': 'the script',
    });
  });

  // A version replaces the whole site: publishing a folder that is not one would blank it.
  it('refuses a folder without a page', async () => {
    await writeFile(path.join(folder, 'other.txt'), 'not a site');

    await expect(readFolder(folder)).rejects.toThrow('there is no index.html in it');
  });
});
