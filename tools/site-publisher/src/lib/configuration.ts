import type { ApiService } from './site-configuration.js';

/** What reaching Google takes. */
export interface Access {
  /** A short-lived Google access token. Never logged. */
  readonly token: string;
  /** Needed with the token of a person, not with the one of a service account. */
  readonly quotaProject: string | undefined;
}

/** What a version is made of, read from the environment and checked before anything is sent. */
export interface Configuration {
  /** Name of the Firebase Hosting site. */
  readonly site: string;
  /** The built front. */
  readonly folder: string;
  readonly api: ApiService;
  readonly access: Access;
}

type Environment = Readonly<Record<string, string | undefined>>;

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

export function loadConfiguration(source: Environment): Configuration {
  return checked(source, (required) => ({
    site: required('HOSTING_SITE'),
    folder: required('SITE_FOLDER'),
    api: { name: required('API_SERVICE'), region: required('REGION') },
    access: accessOf(source, required),
  }));
}

export function loadAccess(source: Environment): Access {
  return checked(source, (required) => accessOf(source, required));
}

const accessOf = (source: Environment, required: (name: string) => string): Access => ({
  token: required('GOOGLE_ACCESS_TOKEN'),
  quotaProject: valueOf(source, 'GOOGLE_QUOTA_PROJECT') || undefined,
});

const valueOf = (source: Environment, name: string): string => source[name]?.trim() ?? '';

/** Reads the variables, then refuses with the list of all that are missing. */
function checked<T>(source: Environment, read: (required: (name: string) => string) => T): T {
  const missing: string[] = [];
  const value = read((name) => {
    const found = valueOf(source, name);
    if (found === '') {
      missing.push(`${name} is required and is not set`);
    }
    return found;
  });
  if (missing.length > 0) {
    throw new InvalidConfiguration(missing);
  }

  return value;
}
