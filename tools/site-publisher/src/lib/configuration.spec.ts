import { describe, expect, it } from 'vitest';

import { loadAccess, loadConfiguration } from './configuration.js';

const complete = {
  HOSTING_SITE: 'a-site',
  SITE_FOLDER: 'front',
  API_SERVICE: 'an-api',
  REGION: 'europe-west1',
  GOOGLE_ACCESS_TOKEN: 'a-token',
};

describe('loadConfiguration', () => {
  it('reads the site, the folder, the API and the token', () => {
    expect(loadConfiguration(complete)).toStrictEqual({
      site: 'a-site',
      folder: 'front',
      api: { name: 'an-api', region: 'europe-west1' },
      access: { token: 'a-token', quotaProject: undefined },
    });
  });

  it('reads the project a person publishes for, which the deployment has no need of', () => {
    expect(
      loadAccess({ GOOGLE_ACCESS_TOKEN: 'a-token', GOOGLE_QUOTA_PROJECT: 'a-project' }),
    ).toStrictEqual({ token: 'a-token', quotaProject: 'a-project' });
  });

  it('names everything that is missing, at once', () => {
    expect(() => loadConfiguration({ ...complete, SITE_FOLDER: ' ', GOOGLE_ACCESS_TOKEN: '' }))
      .toThrow(`Invalid configuration, nothing was published:
  - SITE_FOLDER is required and is not set
  - GOOGLE_ACCESS_TOKEN is required and is not set`);
  });
});
