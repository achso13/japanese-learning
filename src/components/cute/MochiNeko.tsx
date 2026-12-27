import React from 'react';
import { motion } from 'motion/react';

export type MochiMood = 'wave' | 'cheer' | 'encourage' | 'study' | 'sleepy';

interface MochiNekoProps {
  mood?: MochiMood;
  size?: number;
  className?: string;
  /** Disable ambient idle loop (useful inside tiny logos) */
  staticPose?: boolean;
}

export const MochiNeko: React.FC<MochiNekoProps> = ({
  mood = 'wave',
  size = 88,
  className = '',
  staticPose = false,
}) => {
  const floatAnim =
    staticPose
      ? {}
      : mood === 'cheer'
        ? { y: [0, -8, 0], rotate: [0, -3, 3, 0], transition: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' as const } }
        : mood === 'sleepy'
          ? { scaleY: [1, 1.03, 1], transition: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' as const } }
          : { y: [0, -4, 0], transition: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' as const } };

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
      animate={floatAnim}
    >
      {/* Soft Ground Shadow */}
      <ellipse cx="64" cy="112" rx="34" ry="7" fill="currentColor" opacity="0.08" />

      {/* Cheer Floating Sparkles */}
      {mood === 'cheer' && !staticPose && (
        <>
          <motion.path
            d="M22 30l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5 2.5-5z"
            fill="#F9C74F"
            animate={{ scale: [0.8, 1.25, 0.8], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 1.2, repeat: Infinity }}
            style={{ transformOrigin: '22px 37px' }}
          />
          <motion.path
            d="M108 24l2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4z"
            fill="#FF82AD"
            animate={{ scale: [1.1, 0.75, 1.1], opacity: [1, 0.65, 1] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            style={{ transformOrigin: '108px 30px' }}
          />
        </>
      )}

      {/* Encourage Floating Heart */}
      {mood === 'encourage' && (
        <motion.path
          d="M103 34c0-4 6-5 8-1 2-4 8-3 8 1 0 5-8 10-8 10s-8-5-8-10z"
          fill="#FF82AD"
          animate={staticPose ? {} : { y: [0, -5, 0], scale: [1, 1.12, 1] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          style={{ transformOrigin: '111px 38px' }}
        />
      )}

      {/* Sleepy Floating Zzz */}
      {mood === 'sleepy' && !staticPose && (
        <motion.g
          animate={{ y: [0, -6, 0], opacity: [0.55, 1, 0.55] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <text x="92" y="34" fill="var(--accent-indigo)" fontSize="14" fontWeight="900" fontFamily="Nunito, sans-serif">
            Z
          </text>
          <text x="103" y="23" fill="var(--accent-beni)" fontSize="10" fontWeight="900" fontFamily="Nunito, sans-serif">
            z
          </text>
        </motion.g>
      )}

      {/* Cute Cat Ears */}
      <path
        d="M27 59 L34 25 Q36 19 42 24 L57 40 Z"
        fill="#FFFDFD"
        stroke="#4A2E3A"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M101 59 L94 25 Q92 19 86 24 L71 40 Z"
        fill="#FFFDFD"
        stroke="#4A2E3A"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M33 51 L37 31 L50 42 Z" fill="#FFA8C5" />
      <path d="M95 51 L91 31 L78 42 Z" fill="#FFA8C5" />

      {/* Chubby Mochi Body */}
      <ellipse
        cx="64"
        cy="74"
        rx="44"
        ry="36"
        fill="#FFFDFD"
        stroke="#4A2E3A"
        strokeWidth="3.4"
      />

      {/* Rosy Blush Cheeks */}
      <ellipse cx="38" cy="80" rx="8.5" ry="5.2" fill="#FFB0CA" opacity="0.88" />
      <ellipse cx="90" cy="80" rx="8.5" ry="5.2" fill="#FFB0CA" opacity="0.88" />

      {/* Mood-specific Eyes */}
      {mood === 'cheer' ? (
        <>
          <path d="M40 70 Q46 62 52 70" stroke="#3B2630" strokeWidth="3.6" strokeLinecap="round" fill="none" />
          <path d="M76 70 Q82 62 88 70" stroke="#3B2630" strokeWidth="3.6" strokeLinecap="round" fill="none" />
        </>
      ) : mood === 'sleepy' ? (
        <>
          <path d="M41 71 Q47 75 53 71" stroke="#3B2630" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M75 71 Q81 75 87 71" stroke="#3B2630" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <circle cx="47" cy="69" r="5.8" fill="#3B2630" />
          <circle cx="81" cy="69" r="5.8" fill="#3B2630" />
          <circle cx="49" cy="66.8" r="2.1" fill="#FFFFFF" />
          <circle cx="83" cy="66.8" r="2.1" fill="#FFFFFF" />
        </>
      )}

      {/* Mood-specific Mouth */}
      {mood === 'cheer' ? (
        <path
          d="M55 79 Q64 90 73 79 Z"
          fill="#FF82AD"
          stroke="#3B2630"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      ) : mood === 'sleepy' ? (
        <circle cx="64" cy="82" r="3" fill="#FFA8C5" stroke="#3B2630" strokeWidth="2.4" />
      ) : mood === 'encourage' ? (
        <path
          d="M56 80 Q64 87 72 80"
          stroke="#3B2630"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <path
          d="M56 79 Q60 84 64 79 Q68 84 72 79"
          stroke="#3B2630"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}

      {/* Tiny Sakura Flower Hairclip */}
      <g transform="translate(86, 44)">
        <circle cx="0" cy="-6" r="5.2" fill="#FFD4E3" />
        <circle cx="5.7" cy="-1.8" r="5.2" fill="#FFD4E3" />
        <circle cx="3.5" cy="4.8" r="5.2" fill="#FFD4E3" />
        <circle cx="-3.5" cy="4.8" r="5.2" fill="#FFD4E3" />
        <circle cx="-5.7" cy="-1.8" r="5.2" fill="#FFD4E3" />
        <circle cx="0" cy="0" r="3.4" fill="#FFE07D" />
      </g>

      {/* Mood-specific Paws & Props */}
      {mood === 'wave' && (
        <motion.g
          animate={staticPose ? {} : { rotate: [0, 14, -8, 14, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }}
          style={{ transformOrigin: '24px 92px' }}
        >
          <ellipse cx="20" cy="84" rx="10" ry="12" transform="rotate(-24 20 84)" fill="#FFFDFD" stroke="#4A2E3A" strokeWidth="3.2" />
          <circle cx="17" cy="81" r="2.2" fill="#FFA8C5" />
          <circle cx="22" cy="82" r="2.2" fill="#FFA8C5" />
          <ellipse cx="20" cy="87" rx="3.4" ry="2.6" fill="#FFA8C5" />
        </motion.g>
      )}

      {mood === 'cheer' && (
        <>
          <ellipse cx="22" cy="70" rx="9" ry="11" transform="rotate(-35 22 70)" fill="#FFFDFD" stroke="#4A2E3A" strokeWidth="3.2" />
          <ellipse cx="106" cy="70" rx="9" ry="11" transform="rotate(35 106 70)" fill="#FFFDFD" stroke="#4A2E3A" strokeWidth="3.2" />
        </>
      )}

      {mood === 'study' && (
        <g transform="translate(38, 92)">
          <rect x="0" y="2" width="26" height="17" rx="3" fill="#BFE0FF" stroke="#4A2E3A" strokeWidth="2.8" />
          <rect x="26" y="2" width="26" height="17" rx="3" fill="#FFD4E3" stroke="#4A2E3A" strokeWidth="2.8" />
          <line x1="6" y1="8" x2="20" y2="8" stroke="#4A2E3A" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          <line x1="6" y1="13" x2="18" y2="13" stroke="#4A2E3A" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          <line x1="32" y1="8" x2="46" y2="8" stroke="#4A2E3A" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          <line x1="32" y1="13" x2="44" y2="13" stroke="#4A2E3A" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        </g>
      )}
    </motion.svg>
  );
};
