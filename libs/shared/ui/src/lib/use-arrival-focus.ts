import { useEffect, useRef, type RefObject } from 'react';

/**
 * Takes the focus to an element when it comes up, for one that replaces what the user had under
 * their finger or in their reader.
 */
export function useArrivalFocus<T extends HTMLElement>(): RefObject<T | null> {
  const arrived = useRef<T>(null);
  useEffect(() => {
    arrived.current?.focus();
  }, []);

  return arrived;
}
