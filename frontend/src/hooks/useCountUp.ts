import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

export interface UseCountUpOptions {
  /** Animation duration in milliseconds. */
  duration?: number;
  /** Number of decimal places to display while animating. */
  decimals?: number;
}

/**
 * Smoothly animates a displayed number toward `target` whenever the target
 * changes. It animates from 0 on first mount (so values that appear after a
 * skeleton/loading state count up), does not restart on unrelated renders,
 * cancels in-flight frames on unmount/target change, and snaps directly to the
 * target when the user prefers reduced motion.
 */
export function useCountUp(target: number, { duration = 600, decimals = 0 }: UseCountUpOptions = {}): number {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [initial] = useState(() => (prefersReducedMotion() ? safeTarget : 0));
  const [display, setDisplay] = useState(initial);
  const displayRef = useRef(initial);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const end = Number.isFinite(target) ? target : 0;
    const start = displayRef.current;

    if (start === end) return;

    if (prefersReducedMotion() || duration <= 0 || typeof requestAnimationFrame !== 'function') {
      displayRef.current = end;
      setDisplay(end);
      return;
    }

    const factor = 10 ** Math.max(0, decimals);
    const round = (value: number) => Math.round(value * factor) / factor;
    let startedAt: number | null = null;

    const tick = (now: number) => {
      if (startedAt === null) startedAt = now;
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = progress >= 1 ? end : round(start + (end - start) * eased);
      displayRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        frameRef.current = null;
      }
    };

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [target, duration, decimals]);

  return display;
}
