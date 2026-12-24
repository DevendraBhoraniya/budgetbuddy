import { useEffect, useRef, useState } from 'react';

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animates from 0 on mount, then toward each new `value`, over `duration` ms. Null jumps instantly. */
export const useTweenNumber = (value: number | null, duration = 900): number | null => {
  const [display, setDisplay] = useState<number | null>(() =>
    value === null || prefersReducedMotion() ? value : 0
  );
  const fromRef = useRef<number | null>(value === null || prefersReducedMotion() ? value : 0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (value === null || prefersReducedMotion()) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const from = fromRef.current ?? 0;
    if (from === value) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const current = from + (value - from) * easeOut(p);
      setDisplay(current);
      fromRef.current = current;
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration]);

  return display;
};
