import { describe, expect, it } from 'vitest';

import { aJpeg, aRunningApi, idOf } from './testing/running-api';

/**
 * What the browser may keep of an image (specs/005-authentication, research.md §7): the image, but
 * not the right to show it. It asks again before every display, so that a device signed out since
 * is refused — and the answer is a 304, which costs the bucket nothing.
 */
const aThumbnail = () =>
  new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 7])], { type: 'image/jpeg' });

const unknownScan = '1f9c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b';

const etagOf = (response: Response) => response.headers.get('etag') ?? 'no etag';

const cachingOf = (response: Response) => ({
  status: response.status,
  cache: response.headers.get('cache-control'),
  etag: response.headers.get('etag'),
});

describe.each(['photo', 'thumbnail'])('the %s of a scan, cache headers', (kind) => {
  const { upload, get } = aRunningApi();
  const anImage = async () => {
    const id = idOf(await (await upload(aJpeg(), 'IMG_1.jpg', aThumbnail())).json());
    return `/shelf-photos/${id}/${kind}`;
  };

  it('may be kept, and must be asked again', async () => {
    const { status, cache, etag } = cachingOf(await get(await anImage()));

    expect({ status, cache }).toStrictEqual({ status: 200, cache: 'private, no-cache' });
    expect(etag).toMatch(/^"[^"]+"$/u);
  });

  it('is not sent again to a browser that has it', async () => {
    const image = await anImage();
    const etag = etagOf(await get(image));

    const response = await get(image, { 'if-none-match': etag });

    expect(cachingOf(response)).toStrictEqual({ status: 304, cache: 'private, no-cache', etag });
    await expect(response.text()).resolves.toBe('');
  });

  // An intermediary that compresses an answer weakens its tag: it still names the same image.
  it('is not sent again when its tag comes back weakened, or among others', async () => {
    const image = await anImage();
    const etag = etagOf(await get(image));

    expect((await get(image, { 'if-none-match': `W/${etag}` })).status).toBe(304);
    expect((await get(image, { 'if-none-match': `"another", ${etag}` })).status).toBe(304);
  });

  it('is sent to a browser that has another image', async () => {
    const etag = etagOf(await get(await anImage()));

    expect((await get(await anImage(), { 'if-none-match': etag })).status).toBe(200);
  });

  it('leaves nothing to keep when the scan is unknown (404)', async () => {
    const response = await get(`/shelf-photos/${unknownScan}/${kind}`);

    expect(cachingOf(response)).toStrictEqual({
      status: 404,
      cache: 'private, no-store',
      etag: null,
    });
  });
});

describe('the photo and the thumbnail of one scan', () => {
  const { upload, get } = aRunningApi();

  it('have each their own tag', async () => {
    const id = idOf(await (await upload(aJpeg(), 'IMG_1.jpg', aThumbnail())).json());
    const [photo, thumbnail] = await Promise.all([
      get(`/shelf-photos/${id}/photo`),
      get(`/shelf-photos/${id}/thumbnail`),
    ]);

    expect(photo.headers.get('etag')).not.toBe(thumbnail.headers.get('etag'));
  });
});

describe('the photo of a scan whose bucket lost it', () => {
  const { upload, get, losePhotos } = aRunningApi();

  it('leaves nothing to keep (502)', async () => {
    const id = idOf(await (await upload(aJpeg())).json());
    losePhotos();

    const response = await get(`/shelf-photos/${id}/photo`);

    expect(cachingOf(response)).toStrictEqual({
      status: 502,
      cache: 'private, no-store',
      etag: null,
    });
  });

  // The bucket no longer answers: a 304 proves that it was not asked.
  it('is confirmed to a browser that has it, without reading the bucket', async () => {
    const id = idOf(await (await upload(aJpeg())).json());
    const etag = etagOf(await get(`/shelf-photos/${id}/photo`));
    losePhotos();

    expect((await get(`/shelf-photos/${id}/photo`, { 'if-none-match': etag })).status).toBe(304);
  });
});
