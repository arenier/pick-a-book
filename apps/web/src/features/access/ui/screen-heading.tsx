import type { ReactNode } from 'react';

import { useArrivalFocus } from './use-arrival-focus';

/** The heading of a screen that takes the place of another. */
export function ScreenHeading({ children }: { readonly children: ReactNode }) {
  const heading = useArrivalFocus<HTMLHeadingElement>();

  return (
    // The focus is only there for a reader to start from: a heading is not acted upon, so it draws
    // no ring.
    <h2 ref={heading} tabIndex={-1} className="font-medium outline-none">
      {children}
    </h2>
  );
}
