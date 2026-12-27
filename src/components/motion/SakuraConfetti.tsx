import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface SakuraConfettiProps {
  active: boolean;
}

const COLORS = ['#FF82AD', '#FFD1E1', '#F9C74F', '#63DCA9', '#8CB5FF', '#FFA8C5'];

export const SakuraConfetti: React.FC<SakuraConfettiProps> = ({ active }) => {
  const prefersReduced = useReducedMotion();

  const pieces = useMemo(() => {
    return Array.from({ length: 26 }, (_, i) => {
      const seed = (i * 37 + 13) % 100;
      const left = (i / 26) * 96 + (seed % 5);
      const delay = ((i * 19) % 10) * 0.08;
      const duration = 2.2 + ((i * 11) % 8) * 0.16;
      const sway = (i % 2 === 0 ? 1 : -1) * (18 + (seed % 28));
      const size = 9 + (seed % 7);
      const isPetal = i % 3 !== 0;
      const color = COLORS[i % COLORS.length];
      const rotEnd = (i % 2 === 0 ? 1 : -1) * (240 + (seed % 180));
      return { id: i, left, delay, duration, sway, size, isPetal, color, rotEnd };
    });
  }, []);

  if (!active || prefersReduced) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
      aria-hidden="true"
    >
      {pieces.map((p) => (
        <motion.svg
          key={p.id}
          width={p.size}
          height={p.size}
          viewBox="0 0 16 16"
          className="absolute -top-6"
          style={{ left: `${p.left}%` }}
          initial={{ y: -24, x: 0, opacity: 1, rotate: 0 }}
          animate={{
            y: '105vh',
            x: [0, p.sway, -p.sway * 0.6, p.sway * 0.3],
            rotate: p.rotEnd,
            opacity: [1, 1, 0.9, 0],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            ease: 'easeIn',
          }}
        >
          {p.isPetal ? (
            <path
              d="M8 1C12 3 15 8 11 13C9.5 14.8 8.5 13 8 12.2C7.5 13 6.5 14.8 5 13C1 8 4 3 8 1Z"
              fill={p.color}
            />
          ) : (
            <path
              d="M8 0L10 5.5L16 8L10 10.5L8 16L6 10.5L0 8L6 5.5Z"
              fill={p.color}
            />
          )}
        </motion.svg>
      ))}
    </div>
  );
};
