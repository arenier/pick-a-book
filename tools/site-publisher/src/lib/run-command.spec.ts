import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { aHostingServer, type HostingServer, TOKEN } from '../testing/a-hosting-server.js';
import { runCommand } from './run-command.js';

/** One run of the tool: its exit code, and what it printed on each side. */
async function run(
  argv: readonly string[],
  environment: Record<string, string>,
  server: HostingServer,
) {
  const printed: string[] = [];
  const told: string[] = [];
  const exitCode = await runCommand(argv, environment, {
    print: (line) => {
      printed.push(line);
    },
    tell: (line) => {
      told.push(line);
    },
    apiRoot: server.apiRoot,
  });

  return { exitCode, printed, told };
}

/** A fake Hosting and a built front, new for each test. Called inside a `describe`. */
function aSiteToPublish() {
  const site: { server?: HostingServer; folder?: string } = {};

  beforeEach(async () => {
    site.server = await aHostingServer();
    site.folder = await mkdtemp(path.join(tmpdir(), 'site-'));
    await writeFile(path.join(site.folder, 'index.html'), 'the page');
  });

  afterEach(async () => {
    await site.server?.close();
    await rm(site.folder ?? '', { recursive: true });
  });

  return () => {
    const { server, folder } = site;
    if (server === undefined || folder === undefined) {
      throw new Error('asked for outside a test');
    }
    const environment = {
      HOSTING_SITE: 'a-site',
      SITE_FOLDER: folder,
      API_SERVICE: 'an-api',
      REGION: 'europe-west1',
      GOOGLE_ACCESS_TOKEN: TOKEN,
    };

    return { server, environment };
  };
}

describe('runCommand', () => {
  const siteToPublish = aSiteToPublish();

  // The deployment captures what is printed: the name of the version, and nothing else.
  it('prepares the folder, and prints the version alone', async () => {
    const { server, environment } = siteToPublish();
    const { exitCode, printed } = await run(['prepare'], environment, server);

    expect({ exitCode, printed }).toStrictEqual({
      exitCode: 0,
      printed: ['sites/a-site/versions/v1'],
    });
    expect(server.contents()).toStrictEqual({ '/index.html': 'the page' });
    expect(server.released).toBeUndefined();
  });

  it('releases the version it is given, with the token alone', async () => {
    const { server, environment } = siteToPublish();
    const [version = ''] = (await run(['prepare'], environment, server)).printed;

    const { exitCode } = await run(['release', version], { GOOGLE_ACCESS_TOKEN: TOKEN }, server);

    expect(exitCode).toBe(0);
    expect(server.released).toBe(version);
  });

  it.each([
    ['no command', [], 'usage:'],
    ['a command it does not know', ['publish'], 'usage:'],
    ['nothing in the environment', ['prepare'], 'HOSTING_SITE is required'],
    ['no token', ['release', 'sites/a-site/versions/v1'], 'GOOGLE_ACCESS_TOKEN is required'],
  ])('fails on %s, says why, and prints nothing', async (_name, argv, reason) => {
    const { server } = siteToPublish();
    const { exitCode, printed, told } = await run(argv, {}, server);

    expect({ exitCode, printed }).toStrictEqual({ exitCode: 1, printed: [] });
    expect(told.join('\n')).toContain(reason);
    expect(server.requests).toStrictEqual([]);
  });
});
