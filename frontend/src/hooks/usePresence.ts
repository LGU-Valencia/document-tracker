import { useEffect, useState } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

export type PresenceState = 'open' | 'closed';

/**
 * Keeps a conditionally-rendered element mounted long enough to play its
 * exit animation, then unmounts it. With `prefers-reduced-motion: reduce`
 * the element unmounts immediately.
 */
export function usePresence(open: boolean, exitDuration = 140): { mounted: boolean; state: PresenceState } {
  const [mounted, setMounted] = useState(open);
  const [state, setState] = useState<PresenceState>(open ? 'open' : 'closed');

  useEffect(() => {
    if (open) {
      setMounted(true);
      setState('open');
      return;
    }

    if (!mounted) return;

    setState('closed');
    if (prefersReducedMotion()) {
      setMounted(false);
      return;
    }

    const timer = window.setTimeout(() => setMounted(false), exitDuration);
    return () => window.clearTimeout(timer);
  }, [open, exitDuration, mounted]);

  return { mounted, state };
}
