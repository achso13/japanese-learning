import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface SparkleBurstProps {
  /** Incrementing key triggers a fresh burst animation */
  triggerKey: number;
  className?: string;
}

const PARTICLES = [
  { x: -24, y: -22, color: '#FF82AD', size: 8, rot: 25 },
  { x: 24, y: -20, color: '#F9C74F', size: 9, rot: -20 },
  { x: -28, y: 8, color: '#63DCA9', size: 7, rot: 40 },
  { x: 28, y: 10, color: '#8CB5FF', size: 8, rot: -35 },
  { x: 0, y: -30, color: '#FFD4E3', size: 7, rot: 15 },
  { x: 10, y: 26, color: '#F9C74F', size: 6, rot: 45 },
];

export const SparkleBurst: React.FC<SparkleBurstProps> = ({ triggerKey, className = '' }) => {
  return (
    <span
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible ${className}`}
      aria-hidden="true"
    >
      <AnimatePresence>
        {triggerKey > 0 && (
          <motion.span
            key={triggerKey}
            className="relative flex items-center justify-center"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
          >
            {PARTICLES.map((p, idx) => (
              <motion.svg
                key={idx}
                width={p.size}
                height={p.size}
                viewBox="0 0 12 12"
                className="absolute"
                initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                animate={{
                  x: p.x,
                  y: p.y,
                  scale: [0, 1.25, 0],
                  opacity: [1, 1, 0],
                  rotate: p.rot,
                }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              >
                <path
                  d="M6 0L7.6 4.4L12 6L7.6 7.6L6 12L4.4 7.6L0 6L4.4 4.4Z"
                  fill={p.color}
                />
              </motion.svg>
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};
