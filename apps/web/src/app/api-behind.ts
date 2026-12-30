import type { Access } from './access';
import { boundApi, type BoundApi } from './bound-api';
import { fetchBehindAccess } from './fetch-behind-access';
import { watchedFetch } from './watched-fetch';

/** The API of the slices, which waits for the access to be settled, and closes it when refused. */
export function apiBehind(access: Access): BoundApi {
  const watched = watchedFetch(
    async (input, init) => fetch(input, init),
    () => {
      access.close();
    },
  );

  return boundApi(fetchBehindAccess(watched, access));
}
