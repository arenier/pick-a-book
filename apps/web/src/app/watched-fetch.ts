import { codeOf } from '../features/access/api/http';

/**
 * A `fetch` that tells when the API refuses a request for want of a sign-in, and hands every
 * response over untouched. No slice knows of the access: the shell takes their screens away
 * (specs/005-authentication, research.md §9).
 */
export function watchedFetch(send: typeof fetch, onRefused: () => void): typeof fetch {
  return async (input, init) => {
    const response = await send(input, init);
    if (response.status === 401 && (await isSignInRequired(response.clone()))) {
      onRefused();
    }

    return response;
  };
}

async function isSignInRequired(response: Response): Promise<boolean> {
  try {
    return codeOf(await response.json()) === 'SIGN_IN_REQUIRED';
  } catch {
    // Not JSON: something else than the API refused.
    return false;
  }
}
