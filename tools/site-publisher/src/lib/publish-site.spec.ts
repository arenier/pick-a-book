import { afterEach, describe, expect, it } from 'vitest';

import {
  aHostingServer,
  type HostingScript,
  type HostingServer,
  TOKEN,
} from '../testing/a-hosting-server.js';
import { type HostingAccess, prepareVersion, releaseVersion } from './publish-site.js';

const configuration = { headers: [], rewrites: [] };
const files = new Map([
  ['/index.html', Buffer.from('<p>the page</p>')],
  ['/assets/index-abc.js', Buffer.from('the script')],
]);

/** Fake Hostings, one per publication, stopped after each test. Called inside a `describe`. */
function aHosting() {
  const servers: HostingServer[] = [];

  afterEach(async () => {
    await Promise.all(servers.splice(0).map(async (server) => server.close()));
  });

  return async (script: HostingScript = {}, access: Partial<HostingAccess> = {}) => {
    const server = await aHostingServer(script);
    servers.push(server);
    const hosting = { token: TOKEN, apiRoot: server.apiRoot, timeoutMs: 5000, ...access };
    const prepare = async () => prepareVersion({ site: 'a-site', files, configuration }, hosting);
    const publish = async () => releaseVersion((await prepare()).version, hosting);

    return { server, prepare, publish, hosting };
  };
}

const messageOf = async (publish: () => Promise<unknown>): Promise<string> =>
  publish().then(() => 'published', String);

/** Refuses the requests that match. */
const refusing = (request: RegExp, message = 'not allowed'): HostingScript => ({
  refuse: (received) => (request.test(received) ? { status: 403, message } : undefined),
});

// The deployment prepares the site before it touches the API, and releases it after: whatever can
// be refused is refused while production is whole.
describe('prepareVersion', () => {
  const publishedOn = aHosting();

  it('hands every file over, under its path, and closes the version', async () => {
    const { server, prepare } = await publishedOn();

    await expect(prepare()).resolves.toStrictEqual({
      version: 'sites/a-site/versions/v1',
      files: 2,
      sent: 2,
    });

    expect(server.contents()).toStrictEqual({
      '/index.html': '<p>the page</p>',
      '/assets/index-abc.js': 'the script',
    });
    expect(server.configuration).toStrictEqual({ config: configuration });
    expect(server.finalized).toBe(true);
  });

  it('puts nothing online', async () => {
    const { server, prepare } = await publishedOn();

    await prepare();

    expect(server.released).toBeUndefined();
  });

  it('does not send again a file Google already has', async () => {
    const { server, prepare } = await publishedOn({ known: () => true });

    await expect(prepare()).resolves.toMatchObject({ files: 2, sent: 0 });

    expect(server.received.size).toBe(0);
    expect(server.finalized).toBe(true);
  });
});

describe('releaseVersion', () => {
  const publishedOn = aHosting();

  it('puts the prepared version online', async () => {
    const { server, publish } = await publishedOn();

    await publish();

    expect(server.released).toBe('sites/a-site/versions/v1');
  });

  // It comes from the output of another job.
  it.each(['', 'v1', 'sites/a-site/versions/', 'sites/a/versions/v1?x=y'])(
    'refuses %j, which names no version',
    async (version) => {
      const { server, hosting } = await publishedOn();

      await expect(releaseVersion(version, hosting)).rejects.toThrow('names no version');
      expect(server.requests).toStrictEqual([]);
    },
  );
});

// Google refuses the token of a person that names no project; the one of a service account has its own.
describe('a request, the project it is counted against', () => {
  const publishedOn = aHosting();

  it('is named on every request when there is one', async () => {
    const { server, publish } = await publishedOn({}, { quotaProject: 'a-project' });

    await publish();

    expect([...server.quotaProjects]).toStrictEqual(['a-project']);
  });

  it('is left out otherwise', async () => {
    const { server, publish } = await publishedOn();

    await publish();

    expect([...server.quotaProjects]).toStrictEqual([undefined]);
  });
});

describe('prepareVersion and releaseVersion, failing', () => {
  const publishedOn = aHosting();

  // The previous version stays online until a release: a failure before it changes nothing.
  it.each([
    ['create the version', /\/versions$/u],
    ['declare the files', /:populateFiles$/u],
    ['send the files', /\/upload\//u],
    ['finalize the version', /^PATCH/u],
    ['release the version', /\/releases/u],
  ])('stops at "%s", names it, and releases nothing', async (name, request) => {
    const { server, publish } = await publishedOn(refusing(request));

    await expect(messageOf(publish)).resolves.toBe(
      `PublicationFailed: could not ${name}: HTTP 403, not allowed`,
    );
    expect(server.released).toBeUndefined();
    expect(server.requests.at(-1)).toMatch(request);
  });
});

describe('a failure, saying why', () => {
  const publishedOn = aHosting();

  it('never repeats the token, even when the answer does', async () => {
    const { publish } = await publishedOn(refusing(/./u, `invalid token ${TOKEN}`));

    await expect(messageOf(publish)).resolves.not.toContain(TOKEN);
  });

  it('gives up on a request that is never answered', async () => {
    const { server, publish } = await publishedOn({ ignore: () => true }, { timeoutMs: 50 });

    await expect(messageOf(publish)).resolves.toBe(
      'PublicationFailed: could not create the version: no answer in time',
    );
    expect(server.requests).toHaveLength(1);
  });

  it('says so when nothing answers', async () => {
    const { server, publish } = await publishedOn();
    await server.close();

    await expect(messageOf(publish)).resolves.toBe(
      'PublicationFailed: could not create the version: no connection',
    );
  });
});
