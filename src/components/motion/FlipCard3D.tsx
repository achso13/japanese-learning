import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FLIP_SPRING } from '../../lib/motionPresets';

interface FlipCard3DProps {
  cardKey: string | number;
  direction?: number;
  flipped: boolean;
  onFlip: () => void;
  front: React.ReactNode;
  back: React.ReactNode;
  ariaLabel?: string;
}

/**
 * Genuine 3D flip card (rotateY 180deg) with directional slide between cards.
 * Uses CSS grid stacking so both faces share height without clipping on mobile.
 */
export const FlipCard3D: React.FC<FlipCard3DProps> = ({
  cardKey,
  direction = 1,
  flipped,
  onFlip,
  front,
  back,
  ariaLabel = 'Balik kartu flashcard',
}) => {
  return (
    <div className="perspective-1000 w-full overflow-x-clip py-1">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={cardKey}
          initial={{ opacity: 0, x: direction >= 0 ? 40 : -40, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: direction >= 0 ? -40 : 40, scale: 0.96 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            role="button"
            tabIndex={0}
            aria-label={ariaLabel}
            aria-pressed={flipped}
            onClick={onFlip}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                onFlip();
              }
            }}
            animate={{ rotateY: flipped ? 180 : 0 }}
            whileTap={{ scale: 0.985 }}
            transition={FLIP_SPRING}
            className="preserve-3d relative grid grid-cols-1 grid-rows-1 w-full cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-beni)] rounded-3xl"
          >
            {/* Front Face */}
            <div className="backface-hidden col-start-1 row-start-1 paper-card flex min-h-72 flex-col items-center justify-center rounded-3xl p-6 text-center">
              {front}
            </div>

            {/* Back Face */}
            <div className="backface-hidden rotate-y-180 col-start-1 row-start-1 paper-card flex min-h-72 flex-col items-center justify-center rounded-3xl p-6 text-center">
              {back}
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
