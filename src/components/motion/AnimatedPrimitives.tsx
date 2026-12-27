import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { GENTLE_SPRING } from '../../lib/motionPresets';

export const AnimatedProgressBar: React.FC<{
  percent: number;
  color: string;
  heightClass?: string;
}> = ({ percent, color, heightClass = 'h-2' }) => {
  const safe = Math.max(0, Math.min(100, percent));
  return (
    <div className={`${heightClass} w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]`}>
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
        initial={{ width: 0 }}
        animate={{ width: `${safe}%` }}
        transition={GENTLE_SPRING}
      />
    </div>
  );
};

export const AnimatedCounter: React.FC<{
  value: number;
  suffix?: string;
  durationMs?: number;
}> = ({ value, suffix = '', durationMs = 650 }) => {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(eased * value));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs, prefersReduced]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
};
