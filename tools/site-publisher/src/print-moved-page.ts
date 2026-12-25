import { movedPage } from './lib/moved-page.js';

// Prints the page that replaces the front at its old address: `node print-moved-page.js <origin>`.
process.stdout.write(movedPage(process.argv[2] ?? ''));
