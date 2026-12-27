import { motion } from 'motion/react';
import { BOUNCY_SPRING } from '../../lib/motionPresets';

export interface SlidingTabItem<T extends string> {
  id: T;
  label: string;
}

interface SlidingTabsProps<T extends string> {
  layoutId: string;
  tabs: Array<SlidingTabItem<T>>;
  value: T;
  onChange: (next: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}

export function SlidingTabs<T extends string>({
  layoutId,
  tabs,
  value,
  onChange,
  className = '',
  size = 'md',
}: SlidingTabsProps<T>) {
  const colsClass =
    tabs.length === 2
      ? 'grid-cols-2'
      : tabs.length === 3
        ? 'grid-cols-3'
        : tabs.length === 4
          ? 'grid-cols-4'
          : 'grid-cols-2';

  return (
    <div
      className={`grid ${colsClass} gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1 ${className}`}
      role="tablist"
    >
      {tabs.map((tab) => {
        const active = value === tab.id;
        return (
          <motion.button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            whileTap={{ scale: 0.94 }}
            onClick={() => onChange(tab.id)}
            className={`relative z-0 flex items-center justify-center rounded-xl font-bold whitespace-nowrap cursor-pointer transition-colors ${
              size === 'sm'
                ? tabs.length >= 4
                  ? 'min-h-9 px-1 sm:px-2.5 text-[11px] sm:text-xs'
                  : 'min-h-9 px-2 text-xs'
                : 'min-h-10 px-2.5 text-xs sm:text-sm'
            } ${
              active
                ? 'text-[var(--accent-beni)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={BOUNCY_SPRING}
                className="absolute inset-0 -z-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] shadow-sm"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
