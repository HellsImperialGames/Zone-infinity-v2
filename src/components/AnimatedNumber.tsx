import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  className?: string;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  startFromZero?: boolean;
}

/**
 * Smoothly interpolates numeric counters (Cryogon shards, payouts, stats)
 * using an ease-out cubic animation curve at 60fps.
 */
export function AnimatedNumber({
  value,
  className,
  prefix = '',
  suffix = '',
  durationMs = 460,
  startFromZero = false,
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(startFromZero ? 0 : value);
  const currentRef = useRef(startFromZero ? 0 : value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = currentRef.current;
    const targetVal = value;
    if (startVal === targetVal) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || durationMs <= 0) {
      currentRef.current = targetVal;
      setDisplay(targetVal);
      return;
    }

    const startTime = performance.now();
    const diff = targetVal - startVal;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + diff * eased);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = targetVal;
        setDisplay(targetVal);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, durationMs]);

  return (
    <span className={className}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}
