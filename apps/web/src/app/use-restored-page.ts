import { useEffect } from 'react';

/**
 * Tells when the browser brings the page back as it was left, by the back button: nothing is loaded
 * again, and what the page knows may be out of date (specs/005-authentication, research.md §7).
 */
export function useRestoredPage(onRestored: () => void): void {
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        onRestored();
      }
    };
    window.addEventListener('pageshow', onPageShow);

    return () => {
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [onRestored]);
}
