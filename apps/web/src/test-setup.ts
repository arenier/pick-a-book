import { createI18n, setDefaultI18n } from '@pick-a-book/shared-i18n';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

import { resources } from './i18n/resources';

// Testing Library registers its own unmount only when Vitest injects its globals. The specs import
// what they use instead (ADR 0008), so the teardown is registered here — without it, renders pile
// up across tests and a query matching one element per render starts failing on the second test.
afterEach(cleanup);

// The default wait of `findBy*` and `waitFor` is 1 s. `yarn check` runs lint, typecheck and the
// tests of every project at once: a screen that answers in a few milliseconds alone can take longer
// than that on a loaded machine, and a spec must not fail for it.
configure({ asyncUtilTimeout: 4000 });

// jsdom has no way to read the bytes of a file but its `FileReader`: every browser has this one.
Blob.prototype.arrayBuffer = async function arrayBuffer(this: Blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'object' && reader.result !== null) {
        resolve(reader.result);
      }
    });
    reader.addEventListener('error', () => {
      reject(new Error('The file cannot be read'));
    });
    // oxlint-disable-next-line unicorn/prefer-blob-reading-methods -- this is the method it prefers
    reader.readAsArrayBuffer(this);
  });
};

// The specs read French, pinned here: jsdom announces `en-US`, which the interface would follow
// (ADR 0011). A spec about English hands its own instance down through `I18nProvider`.
//
// Strict: a test exercising a path with an unknown key or a missing interpolation value fails,
// instead of rendering the raw key or a sentence with a hole in it.
setDefaultI18n(await createI18n(resources, { language: 'fr', strict: true }));
