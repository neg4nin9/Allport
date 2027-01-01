import { useEffect, useState } from 'react';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setReduced(media.matches);
    handleChange();
    media.addEventListener?.('change', handleChange);
    return () => media.removeEventListener?.('change', handleChange);
  }, []);

  return reduced;
}

export function usePresence(open: boolean, exitDurationMs = 160) {
  const reduced = usePrefersReducedMotion();
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }

    if (!mounted) return;
    if (reduced || exitDurationMs <= 0) {
      setMounted(false);
      return;
    }

    const timeout = window.setTimeout(() => setMounted(false), exitDurationMs);
    return () => window.clearTimeout(timeout);
  }, [open, mounted, reduced, exitDurationMs]);

  const shouldRemainMounted =
    open || (mounted && !reduced && exitDurationMs > 0);

  return {
    mounted: shouldRemainMounted,
    exiting: !open && shouldRemainMounted,
  };
}
