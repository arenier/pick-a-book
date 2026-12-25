import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { gunzipSync } from 'node:zlib';

/**
 * Firebase Hosting as its REST guide describes it (https://firebase.google.com/docs/hosting/api-deploy),
 * over real HTTP: a version is created, told its files, sent those it asks for, finalized, then
 * released. Bytes that are not those of their hash are refused, as is a request without the token.
 */
export const TOKEN = 'a-token-that-must-not-leak';

const VERSION = 'sites/a-site/versions/v1';

interface Refusal {
  readonly status: number;
  readonly message: string;
}

export interface HostingScript {
  /** Hashes Google already has, from an earlier version: it does not ask for them. */
  readonly known?: (hash: string) => boolean;
  /** Answers a request with a refusal, chosen by `METHOD path`. */
  readonly refuse?: (request: string) => Refusal | undefined;
  /** Leaves a request without an answer. */
  readonly ignore?: (request: string) => boolean;
}

async function bodyOf(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    if (Buffer.isBuffer(chunk)) {
      chunks.push(chunk);
    }
  }
  return Buffer.concat(chunks);
}

function filesOf(body: unknown): Record<string, string> {
  if (typeof body !== 'object' || body === null || !('files' in body)) {
    throw new TypeError('populateFiles was sent no files');
  }
  return Object.fromEntries(
    Object.entries(body.files ?? {}).map(([path, hash]) => [path, String(hash)]),
  );
}

function answerWith(response: ServerResponse, status: number, body: object): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

export class HostingServer {
  /** The requests received, in order: `POST /v1beta1/sites/a-site/versions`. */
  readonly requests: string[] = [];
  /** The unzipped content of each file received, by hash. */
  readonly received = new Map<string, string>();
  /** The body the version was created with. */
  configuration: unknown;
  released: string | undefined;
  /** The projects the requests were counted against, once each; `undefined` when none was named. */
  readonly quotaProjects = new Set<unknown>();
  finalized = false;
  private listing: Record<string, string> = {};
  private readonly http: Server;
  private origin = '';

  constructor(private readonly script: HostingScript) {
    this.http = createServer((request, response) => {
      void this.answer(request, response);
    });
  }

  get apiRoot(): string {
    return `${this.origin}/v1beta1`;
  }

  /** What the site would serve: the content of each path the version was told of. */
  contents(): Record<string, string | undefined> {
    return Object.fromEntries(
      Object.entries(this.listing).map(([path, hash]) => [path, this.received.get(hash)]),
    );
  }

  async listen(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.http.listen(0, '127.0.0.1', resolve);
    });
    const address = this.http.address();
    if (address === null || typeof address === 'string') {
      throw new TypeError('the server has no port');
    }
    this.origin = `http://127.0.0.1:${address.port}`;
  }

  async close(): Promise<void> {
    this.http.closeAllConnections();
    await new Promise<void>((resolve) => {
      this.http.close(() => {
        resolve();
      });
    });
  }

  private async answer(incoming: IncomingMessage, response: ServerResponse): Promise<void> {
    const request = `${incoming.method ?? ''} ${incoming.url ?? ''}`;
    const body = await bodyOf(incoming);
    this.requests.push(request);
    this.quotaProjects.add(incoming.headers['x-goog-user-project']);
    if (this.script.ignore?.(request) === true) {
      return;
    }
    const refusal =
      incoming.headers.authorization === `Bearer ${TOKEN}`
        ? this.script.refuse?.(request)
        : { status: 401, message: 'no token' };
    if (refusal !== undefined) {
      answerWith(response, refusal.status, { error: refusal });
      return;
    }
    try {
      answerWith(response, 200, this.accept(request, body));
    } catch (error) {
      answerWith(response, 400, { error: { message: String(error) } });
    }
  }

  /** What the server does of an accepted request, and what it answers. */
  private accept(request: string, body: Buffer): object {
    if (request === 'POST /v1beta1/sites/a-site/versions') {
      this.configuration = JSON.parse(body.toString('utf8'));
      return { name: VERSION, status: 'CREATED' };
    }
    if (request === `POST /v1beta1/${VERSION}:populateFiles`) {
      return this.declare(filesOf(JSON.parse(body.toString('utf8'))));
    }
    if (request.startsWith(`POST /upload/${VERSION}/files/`)) {
      return this.receive(request.slice(request.lastIndexOf('/') + 1), body);
    }
    if (request === `PATCH /v1beta1/${VERSION}?update_mask=status`) {
      return this.finalize();
    }
    if (request.startsWith('POST /v1beta1/sites/a-site/releases?versionName=')) {
      if (!this.finalized) {
        throw new TypeError('the version is not finalized');
      }
      this.released = decodeURIComponent(request.slice(request.indexOf('=') + 1));
      return { name: 'sites/a-site/releases/r1' };
    }
    throw new TypeError(`unexpected request: ${request}`);
  }

  private declare(listing: Record<string, string>): object {
    this.listing = listing;
    const required = Object.values(listing).filter((hash) => this.script.known?.(hash) !== true);

    // Like every JSON answer of Google, an empty list is left out.
    return {
      ...(required.length === 0 ? {} : { uploadRequiredHashes: required }),
      uploadUrl: `${this.origin}/upload/${VERSION}/files`,
    };
  }

  private finalize(): object {
    const missing = Object.values(this.listing).filter(
      (hash) => this.script.known?.(hash) !== true && !this.received.has(hash),
    );
    if (missing.length > 0) {
      throw new TypeError(`${missing.length} files were never sent`);
    }
    this.finalized = true;
    return { name: VERSION, status: 'FINALIZED' };
  }

  private receive(hash: string, body: Buffer): object {
    if (createHash('sha256').update(body).digest('hex') !== hash) {
      throw new TypeError('the bytes are not those of the hash');
    }
    this.received.set(hash, gunzipSync(body).toString('utf8'));
    return {};
  }
}

export async function aHostingServer(script: HostingScript = {}): Promise<HostingServer> {
  const server = new HostingServer(script);
  await server.listen();

  return server;
}
