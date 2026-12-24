import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger delay in ms, capped by callers at 300 (5 × 60ms). */
  delay?: number;
  /** "fade" = opacity only (lists, side cards). Default rises 8px. */
  mode?: 'rise' | 'fade';
}

/** Reveals content once when it enters the viewport (15% threshold). Reduced-motion resolves instantly via global CSS. */
export const Reveal = ({ children, className, delay = 0, mode = 'rise' }: RevealProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        'transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,transform]',
        revealed ? 'translate-y-0 opacity-100' : mode === 'fade' ? 'opacity-0' : 'translate-y-3 opacity-0',
        className
      )}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
};
