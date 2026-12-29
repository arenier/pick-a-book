import { once } from 'node:events';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateKeyPairSync, sign } from 'node:crypto';
import { text } from 'node:stream/consumers';

import { afterAll, beforeAll } from 'vitest';

type Answer = (response: ServerResponse) => void;

/** Said in the claims as any other host: whatever is asked there goes to the local server. */
const ISSUER = 'https://openid.test';

const encoded = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** A token signed as Google signs its own, RS256, with a key drawn for the run. */
function aTokenSigner() {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return (claims: Record<string, unknown>): string => {
    const content = `${encoded({ alg: 'RS256', kid: 'spec' })}.${encoded(claims)}`;
    return `${content}.${sign('RSA-SHA256', Buffer.from(content), privateKey).toString('base64url')}`;
  };
}

const saying =
  (status: number, body: string): Answer =>
  (response) => {
    response.writeHead(status, { 'content-type': 'application/json' }).end(body);
  };

const silent: Answer = () => {
  // Nothing is written: the connection stays open until the caller gives up.
};

const hangingUp: Answer = (response) => {
  response.destroy();
};

/** An HTTP server that keeps the forms it receives, listening for the specs of a `describe`. */
function aListeningServer() {
  const received: URLSearchParams[] = [];
  const script = { answer: saying(500, '{}') };
  const respond = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    received.push(new URLSearchParams(await text(request)));
    script.answer(response);
  };
  const server = createServer((request, response) => void respond(request, response));

  beforeAll(async () => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
  });

  afterAll(async () => {
    server.closeAllConnections();
    server.close();
    await once(server, 'close');
  });

  return { received, script, origin: () => `http://127.0.0.1:${portOf(server.address())}` };
}

/**
 * The part of an OpenID provider the adapter talks to, over real HTTP: the endpoint that redeems a
 * code. It answers what the spec tells it, and keeps what it was sent. Called inside a `describe`.
 */
export function anOpenIdServer() {
  const signed = aTokenSigner();
  const { received, script, origin } = aListeningServer();
  const willAnswer = (status: number, body: string) => {
    script.answer = saying(status, body);
  };

  return {
    endpoints: {
      issuer: ISSUER,
      authorization_endpoint: `${ISSUER}/authorize`,
      token_endpoint: `${ISSUER}/token`,
    },
    /** The transport of the adapter, led to this server. */
    fetch: async (url: string, init: RequestInit): Promise<Response> =>
      fetch(`${origin()}${new URL(url).pathname}`, init),
    received,
    willAnswer,
    willProve: (claims: Record<string, unknown>) => {
      const id_token = signed(claims);
      willAnswer(
        200,
        JSON.stringify({ access_token: 'an-access-token', token_type: 'Bearer', id_token }),
      );
    },
    willStaySilent: () => {
      script.answer = silent;
    },
    willHangUp: () => {
      script.answer = hangingUp;
    },
  };
}

function portOf(address: AddressInfo | string | null): number {
  if (typeof address !== 'object' || address === null) {
    throw new TypeError('the server listens on no port');
  }
  return address.port;
}
