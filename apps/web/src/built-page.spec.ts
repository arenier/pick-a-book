// @vitest-environment node
import { build } from 'vite';
import { describe, expect, it } from 'vitest';

const buildPage = async (): Promise<string> => {
  const result = await build({
    configFile: `${import.meta.dirname}/../vite.config.mts`,
    logLevel: 'silent',
    build: { write: false },
  });
  const outputs = [result].flat().flatMap((bundle) => ('output' in bundle ? bundle.output : []));
  const page = outputs.find((file) => file.fileName === 'index.html');
  return page?.type === 'asset' ? page.source.toString() : '';
};

// The front is served from https://storage.googleapis.com/<bucket>/index.html, not from the root of
// a host: a link that starts at the root asks another bucket, and the page stays blank.
describe('the built page', () => {
  it('finds its scripts and styles next to itself, wherever it is served from', async () => {
    const page = await buildPage();

    const links = [...page.matchAll(/(?:src|href)="([^"]+)"/gu)].map(([, link]) => link);

    expect(links.length).toBeGreaterThan(1);
    expect(links.filter((link) => !link.startsWith('./'))).toStrictEqual([]);
  }, 60_000);
});
