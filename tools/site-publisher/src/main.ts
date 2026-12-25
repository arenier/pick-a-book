import { loadConfiguration } from './lib/configuration.js';
import { publishSite } from './lib/publish-site.js';
import { readFolder } from './lib/read-folder.js';
import { siteConfiguration } from './lib/site-configuration.js';

// Publishes the built front on Firebase Hosting (ADR 0016): one run, one version, one exit code.
try {
  const { site, folder, api, token, quotaProject } = loadConfiguration(process.env);
  const published = await publishSite(
    { site, files: await readFolder(folder), configuration: siteConfiguration(api) },
    { token, quotaProject },
  );
  process.stdout.write(
    `${published.version} is online: ${published.files} files, ${published.sent} of them new\n`,
  );
} catch (error) {
  // The message alone: ours say what failed, and none carries the token.
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
