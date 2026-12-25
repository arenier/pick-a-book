import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

import type { SiteConfiguration } from './site-configuration.js';

const HOSTING_API = 'https://firebasehosting.googleapis.com/v1beta1';

/** How long one request is waited for: a file of the front is a few hundred kilobytes. */
const TIMEOUT_MS = 60_000;

export interface Site {
  readonly site: string;
  /** What the site holds, whole: path from the root, bytes. */
  readonly files: ReadonlyMap<string, Uint8Array>;
  readonly configuration: SiteConfiguration;
}

export interface HostingAccess {
  readonly token: string;
  /** The project the requests count against: for the token of a person, which has none of its own. */
  readonly quotaProject?: string | undefined;
  /** The specs only: where a fake Hosting listens. */
  readonly apiRoot?: string;
  readonly timeoutMs?: number;
}

export interface Publication {
  readonly version: string;
  readonly files: number;
  /** How many of them Google did not have yet. */
  readonly sent: number;
}

/** A publication that stopped before the release: the site still serves its previous version. */
export class PublicationFailed extends Error {
  constructor(step: string, reason: string) {
    super(`could not ${step}: ${reason}`);
    this.name = 'PublicationFailed';
  }
}

/**
 * Publishes a site as one version, through the REST API of Firebase Hosting
 * (https://firebase.google.com/docs/hosting/api-deploy). The version is made, told every file it
 * holds, sent those Google does not have, closed, then released: online at once, or not at all.
 *
 * A version left unfinished by a failure is never served, and Google drops it after twelve hours.
 */
export async function publishSite(site: Site, access: HostingAccess): Promise<Publication> {
  const ask = requesterWith(access);
  const root = access.apiRoot ?? HOSTING_API;
  const packed = pack(site.files);

  const created = await ask('create the version', 'POST', `${root}/sites/${site.site}/versions`, {
    config: site.configuration,
  });
  const version = textOf(created, 'name', 'create the version');

  const declared = await ask('declare the files', 'POST', `${root}/${version}:populateFiles`, {
    files: Object.fromEntries(packed.listing),
  });
  const required = hashesOf(declared);
  if (required.length > 0) {
    const uploadUrl = textOf(declared, 'uploadUrl', 'declare the files');
    await Promise.all(
      required.map(async (hash) => {
        const bytes = packed.byHash.get(hash);
        if (bytes === undefined) {
          throw new PublicationFailed('send the files', 'Google asks for a file that is not ours');
        }
        await ask('send the files', 'POST', `${uploadUrl}/${hash}`, bytes);
      }),
    );
  }

  await ask('finalize the version', 'PATCH', `${root}/${version}?update_mask=status`, {
    status: 'FINALIZED',
  });
  await ask(
    'release the version',
    'POST',
    `${root}/sites/${site.site}/releases?versionName=${encodeURIComponent(version)}`,
    {},
  );

  return { version, files: site.files.size, sent: required.length };
}

/** Google names a file by the hash of its compressed bytes, and takes those same bytes. */
function pack(files: Site['files']) {
  const listing = new Map<string, string>();
  const byHash = new Map<string, Uint8Array>();
  for (const [path, bytes] of files) {
    const zipped = gzipSync(bytes);
    const hash = createHash('sha256').update(zipped).digest('hex');
    listing.set(path, hash);
    byHash.set(hash, zipped);
  }

  return { listing, byHash };
}

/** One request of a step: its JSON answer, or the failure that names the step. */
function requesterWith(access: HostingAccess) {
  const timeoutMs = access.timeoutMs ?? TIMEOUT_MS;

  return async (
    step: string,
    method: 'POST' | 'PATCH',
    url: string,
    body: object | Uint8Array,
  ): Promise<unknown> => {
    const signal = AbortSignal.timeout(timeoutMs);
    const isFile = body instanceof Uint8Array;
    try {
      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${access.token}`,
          'Content-Type': isFile ? 'application/octet-stream' : 'application/json',
          ...(access.quotaProject === undefined
            ? {}
            : { 'x-goog-user-project': access.quotaProject }),
        },
        body: isFile ? new Uint8Array(body) : JSON.stringify(body),
        signal,
      });
      const text = await response.text();
      if (!response.ok) {
        const reason = `HTTP ${response.status}, ${messageOf(text)}`;
        throw new PublicationFailed(step, reason.replaceAll(access.token, '***'));
      }

      return isFile ? undefined : jsonOf(text);
    } catch (error) {
      if (error instanceof PublicationFailed) {
        throw error;
      }
      // The error of `fetch` is not repeated: it adds nothing but the address.
      throw new PublicationFailed(step, signal.aborted ? 'no answer in time' : 'no connection');
    }
  };
}

function jsonOf(text: string): unknown {
  try {
    const value: unknown = JSON.parse(text);
    return value;
  } catch {
    return undefined;
  }
}

function fieldOf(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null
    ? Object.entries(value).find(([key]) => key === name)?.[1]
    : undefined;
}

/** What Google says of a refusal: `{ "error": { "message": … } }`. */
function messageOf(text: string): string {
  const message = fieldOf(fieldOf(jsonOf(text), 'error'), 'message');

  return typeof message === 'string' ? message : 'without a message';
}

function textOf(answer: unknown, name: string, step: string): string {
  const value = fieldOf(answer, name);
  if (typeof value !== 'string') {
    throw new PublicationFailed(step, `the answer has no ${name}`);
  }

  return value;
}

/** The files Google asks for. An empty list is left out of its answer. */
function hashesOf(answer: unknown): readonly string[] {
  const hashes: unknown = fieldOf(answer, 'uploadRequiredHashes') ?? [];
  if (!Array.isArray(hashes) || !hashes.every((hash) => typeof hash === 'string')) {
    throw new PublicationFailed('declare the files', 'the answer lists no hashes');
  }

  return hashes;
}
