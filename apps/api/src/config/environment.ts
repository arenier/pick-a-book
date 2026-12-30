import { OwnerId } from '@pick-a-book/recognition-domain';
import { unwrap } from '@pick-a-book/shared-result';

import {
  readBibliographicCatalog,
  type BibliographicCatalogConfiguration,
} from './bibliographic-catalog';
import { readDailyLimits } from './daily-limits';
import { readLogFormat, type LogFormat } from './log-format';
import { readShelfScanner, type ShelfScannerConfiguration } from './shelf-scanner';
import { readSignIn, type SignInConfiguration } from './sign-in';
import { readWebOrigin } from './web-origin';

/**
 * Configuration validation at startup.
 *
 * The principle: a missing required variable fails the boot immediately, with the full list
 * of what is missing — rather than an obscure error on the first request that touches the
 * bucket or the database.
 *
 * Hand-written rather than backed by a schema library: a handful of variables, no extra
 * dependency, and the error message is ours. The day the configuration grows, a schema will
 * earn its keep.
 */

export type NodeEnvironment = 'development' | 'test' | 'production';

export interface Environment {
  readonly nodeEnv: NodeEnvironment;
  readonly logFormat: LogFormat;
  readonly port: number;
  /**
   * Postgres connection string, as Neon hands it out (ADR 0006).
   * The domain knows nothing about it: only `infrastructure` uses it.
   */
  readonly databaseUrl: string;
  /** Which VLM answers a scan, and the key it needs (ADR 0005). */
  readonly shelfScanner: ShelfScannerConfiguration;
  /** Which catalogue judges a reconciliation (ADR 0014). */
  readonly bibliographicCatalog: BibliographicCatalogConfiguration;
  /** Optional: without it, the cards come from the BnF alone (specs/004, FR-016). */
  readonly googleBooksApiKey: string | undefined;
  /** Bucket that keeps the shelf photos (ADR 0004). */
  readonly bucketName: string;
  /**
   * Development only: where the GCS emulator listens. Absent in production, where the SDK
   * talks to the real API.
   */
  readonly bucketEmulatorHost: string | undefined;
  /**
   * Owner segment of every bucket key (`{ownerId}/shelf_photo/{id}`). A fixed value: the content is
   * not tied to the account that signs in (ADR 0017).
   */
  readonly ownerId: OwnerId;
  /**
   * Analyses allowed per day, uploads and re-scans together: what bounds the bill while access
   * is open (specs/002-upload-history, FR-015).
   */
  readonly dailyScanLimit: number;
  readonly dailyUploadLimit: number;
  /**
   * The address of the application, front and API alike (ADR 0016): the `Origin` of a request that
   * changes something, and where a sign-in comes back.
   */
  readonly webOrigin: string;
  /** Who signs in, and how (ADR 0017). */
  readonly signIn: SignInConfiguration;
  /**
   * The GCP project the API runs in. Optional: it only lets a log line name its trace by the
   * resource Cloud Logging links on (`projects/{project}/traces/{id}`).
   */
  readonly googleCloudProject: string | undefined;
}

const NODE_ENVIRONMENTS: readonly NodeEnvironment[] = ['development', 'test', 'production'];

const DEFAULT_OWNER_ID = 'default';

export class InvalidEnvironment extends Error {
  constructor(problems: readonly string[]) {
    super(
      [
        'Invalid configuration, startup aborted:',
        ...problems.map((problem) => `  - ${problem}`),
        '',
        'See .env.example for the list of variables and what they are for.',
      ].join('\n'),
    );
    this.name = 'InvalidEnvironment';
  }
}

export function loadEnvironment(source: NodeJS.ProcessEnv = process.env): Environment {
  const problems: string[] = [];
  const readOptional = (name: string) => optional(source, name);

  // Every value is read through a narrowing helper rather than asserted with `as` at the
  // end: the placeholders below never escape, since a non-empty `problems` throws first.
  const databaseUrl = required(source, 'DATABASE_URL', problems);
  if (databaseUrl !== '' && !isPostgresUrl(databaseUrl)) {
    problems.push(
      'DATABASE_URL is not a Postgres connection string — expected a postgres:// or ' +
        'postgresql:// URL',
    );
  }

  const nodeEnv = readNodeEnv(source, problems);
  const logFormat = readLogFormat(readOptional('LOG_FORMAT'), nodeEnv, problems);
  const port = readPort(source, problems);

  const shelfScanner = readShelfScanner(readOptional, nodeEnv, problems);
  const bibliographicCatalog = readBibliographicCatalog(readOptional, nodeEnv, problems);

  const photoStorage = readPhotoStorage(source, problems);
  const dailyLimits = readDailyLimits(readOptional, problems);
  const webOrigin = readWebOrigin(readOptional('WEB_ORIGIN'), nodeEnv, problems);
  const signIn = readSignIn(readOptional, nodeEnv, problems);

  if (problems.length > 0) {
    throw new InvalidEnvironment(problems);
  }

  return {
    nodeEnv,
    logFormat,
    port,
    databaseUrl,
    shelfScanner,
    bibliographicCatalog,
    googleBooksApiKey: readOptional('GOOGLE_BOOKS_API_KEY'),
    ...photoStorage,
    ...dailyLimits,
    webOrigin,
    signIn,
    googleCloudProject: readOptional('GOOGLE_CLOUD_PROJECT'),
  };
}

function readNodeEnv(source: NodeJS.ProcessEnv, problems: string[]): NodeEnvironment {
  const rawNodeEnv = source.NODE_ENV ?? 'development';
  if (isNodeEnvironment(rawNodeEnv)) {
    return rawNodeEnv;
  }

  problems.push(`NODE_ENV is "${rawNodeEnv}" — expected one of ${NODE_ENVIRONMENTS.join(', ')}`);
  return 'development';
}

function readPort(source: NodeJS.ProcessEnv, problems: string[]): number {
  const rawPort = source.PORT ?? '3000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push(`PORT is "${rawPort}" — expected an integer between 1 and 65535`);
  }
  return port;
}

function readPhotoStorage(
  source: NodeJS.ProcessEnv,
  problems: string[],
): Pick<Environment, 'bucketName' | 'bucketEmulatorHost' | 'ownerId'> {
  const bucketName = required(source, 'BUCKET_NAME', problems);

  // The name the emulator docs suggest is a trap: the GCS SDK reads it by itself, as an
  // experimental switch, and builds its download URLs from it without the /storage/v1
  // prefix — uploads work and every read 404s. Ours is passed explicitly instead.
  if (optional(source, 'STORAGE_EMULATOR_HOST') !== undefined) {
    problems.push(
      'STORAGE_EMULATOR_HOST is set — the GCS SDK reads it on its own and misroutes downloads; ' +
        'use BUCKET_EMULATOR_HOST instead',
    );
  }

  return {
    bucketName,
    bucketEmulatorHost: optional(source, 'BUCKET_EMULATOR_HOST'),
    ownerId: readOwnerId(source, problems),
  };
}

/** What makes a valid owner id is the recognition context's rule (`OwnerId`), not ours. */
function readOwnerId(source: NodeJS.ProcessEnv, problems: string[]): OwnerId {
  const raw = optional(source, 'OWNER_ID') ?? DEFAULT_OWNER_ID;
  const ownerId = OwnerId.of(raw);
  if (ownerId.ok) {
    return ownerId.value;
  }

  problems.push(`OWNER_ID is "${raw}" — ${ownerId.error.message}`);
  // The fallback never escapes: a non-empty `problems` throws before the caller returns.
  return unwrap(OwnerId.of(DEFAULT_OWNER_ID));
}

function required(source: NodeJS.ProcessEnv, name: string, problems: string[]): string {
  const value = source[name];
  if (isPresent(value)) {
    return value;
  }

  problems.push(`${name} is required and is not set`);
  return '';
}

/** An optional variable: absent and blank both read as `undefined`, never as `''`. */
function optional(source: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = source[name];

  return isPresent(value) ? value.trim() : undefined;
}

function isPresent(value: string | undefined): value is string {
  return value !== undefined && value.trim().length > 0;
}

/**
 * A connection string that is merely non-empty is not enough: the previous persistence took a
 * filesystem path here (ADR 0006 replaced it), and a leftover path would fail deep inside the
 * driver rather than at boot. Parsing proves the scheme instead of assuming it.
 */
function isPostgresUrl(value: string): boolean {
  const parsed = URL.parse(value);

  return parsed !== null && (parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:');
}

function isNodeEnvironment(value: string): value is NodeEnvironment {
  return NODE_ENVIRONMENTS.some((candidate) => candidate === value);
}

/** Injection token for the validated configuration. */
export const ENVIRONMENT = 'Environment';
