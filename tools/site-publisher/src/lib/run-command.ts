import { loadAccess, loadConfiguration } from './configuration.js';
import { prepareVersion, releaseVersion } from './publish-site.js';
import { readFolder } from './read-folder.js';
import { siteConfiguration } from './site-configuration.js';

const USAGE = 'usage: prepare | release <version>';

export interface Surroundings {
  /** Prints a result, for the caller to capture. */
  readonly print: (line: string) => void;
  /** Tells what happened, for a person to read. */
  readonly tell: (line: string) => void;
  /** The specs only: where a fake Hosting listens. */
  readonly apiRoot?: string;
}

/**
 * One run of the tool, as an exit code: `prepare` hands the built front over and prints the name of
 * its version, `release` puts a version online. Never throws.
 */
export async function runCommand(
  argv: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
  { print, tell, apiRoot }: Surroundings,
): Promise<number> {
  const command = argv.at(0);
  const version = argv.at(1);
  const hosting = apiRoot === undefined ? {} : { apiRoot };
  try {
    if (command === 'prepare') {
      const { site, folder, api, access } = loadConfiguration(environment);
      const prepared = await prepareVersion(
        { site, files: await readFolder(folder), configuration: siteConfiguration(api) },
        { ...access, ...hosting },
      );
      tell(`${prepared.files} files, ${prepared.sent} of them new. Nothing is online yet.`);
      print(prepared.version);
      return 0;
    }
    if (command === 'release' && version !== undefined) {
      await releaseVersion(version, { ...loadAccess(environment), ...hosting });
      tell(`${version} is online`);
      return 0;
    }
    tell(USAGE);
    return 1;
  } catch (error) {
    // The message alone: ours say what failed, and none carries the token.
    tell(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
