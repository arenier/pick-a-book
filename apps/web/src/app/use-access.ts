import { useCallback, useEffect, useState } from 'react';

import type { AccessState } from '../features/access/model/access-state';
import { createAccess, type Access, type AccessOptions } from './access';
import { useStore } from './store';
import { useRestoredPage } from './use-restored-page';

/** The access of this device, for as long as the page lives. The options are read once. */
export function useAccess(options?: AccessOptions): {
  readonly state: AccessState;
  readonly access: Access;
} {
  const [access] = useState(() => createAccess(options));

  useEffect(() => {
    void access.settled();
  }, [access]);

  const restore = useCallback(() => {
    void access.restore();
  }, [access]);
  useRestoredPage(restore);

  return { state: useStore(access), access };
}
