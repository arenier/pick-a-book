import type { ApiService } from './site-configuration.js';

/** What a publication needs, read from the environment and checked before anything is sent. */
export interface Configuration {
  /** Name of the Firebase Hosting site. */
  readonly site: string;
  /** The built front. */
  readonly folder: string;
  readonly api: ApiService;
  /** A short-lived Google access token. Never logged. */
  readonly token: string;
  /** Needed with the token of a person, not with the one of a service account. */
  readonly quotaProject: string | undefined;
}

export class InvalidConfiguration extends Error {
  constructor(problems: readonly string[]) {
    super(
      ['Invalid configuration, nothing was published:', ...problems.map((p) => `  - ${p}`)].join(
        '\n',
      ),
    );
    this.name = 'InvalidConfiguration';
  }
}

export function loadConfiguration(
  source: Readonly<Record<string, string | undefined>>,
): Configuration {
  const problems: string[] = [];
  const valueOf = (name: string): string => source[name]?.trim() ?? '';
  const required = (name: string): string => {
    const value = valueOf(name);
    if (value === '') {
      problems.push(`${name} is required and is not set`);
    }
    return value;
  };

  const configuration = {
    site: required('HOSTING_SITE'),
    folder: required('SITE_FOLDER'),
    api: { name: required('API_SERVICE'), region: required('REGION') },
    token: required('GOOGLE_ACCESS_TOKEN'),
    quotaProject: valueOf('GOOGLE_QUOTA_PROJECT') || undefined,
  };
  if (problems.length > 0) {
    throw new InvalidConfiguration(problems);
  }

  return configuration;
}
