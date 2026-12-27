import type { Transition } from 'motion/react';

export const BOUNCY_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 26,
  mass: 0.85,
};

export const GENTLE_SPRING: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 28,
  mass: 0.9,
};

export const SHEET_SPRING: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.9,
};

export const FLIP_SPRING: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 22,
  mass: 0.9,
};

export const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

export function staggerDelay(index: number, maxItems = 12, step = 0.025): number {
  return Math.min(index, maxItems) * step;
}
