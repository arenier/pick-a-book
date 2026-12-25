import { runCommand } from './lib/run-command.js';

// Publishes the built front on Firebase Hosting (ADR 0016), in two runs: `prepare`, then
// `release <version>`.
process.exitCode = await runCommand(process.argv.slice(2), process.env, {
  print: (line) => {
    process.stdout.write(`${line}\n`);
  },
  tell: (line) => {
    process.stderr.write(`${line}\n`);
  },
});
