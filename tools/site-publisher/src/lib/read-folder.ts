import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const PAGE = '/index.html';

/** The files of a built front, by their path on the site. */
export async function readFolder(folder: string): Promise<ReadonlyMap<string, Buffer>> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry): Promise<[string, Buffer]> => {
        const file = path.join(entry.parentPath, entry.name);
        const onTheSite = `/${path.relative(folder, file).split(path.sep).join('/')}`;
        return [onTheSite, await readFile(file)];
      }),
  );
  const byPath = new Map(files);
  if (!byPath.has(PAGE)) {
    throw new TypeError(`${folder} is not a built front: there is no index.html in it`);
  }

  return byPath;
}
