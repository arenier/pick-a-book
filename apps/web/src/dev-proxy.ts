/** Where `yarn api` listens unless told otherwise. */
const LOCAL_API = 'http://localhost:3000';

/**
 * What Vite relays to the API in development, as the shared address does in production (ADR 0016):
 * the front asks a relative `/api` and never knows where the API is. Read by `vite.config.mts`
 * alone; nothing of the app imports it.
 */
export function apiProxy(environment: { readonly API_PROXY_TARGET?: string }) {
  return { '/api/': { target: environment.API_PROXY_TARGET ?? LOCAL_API } };
}
