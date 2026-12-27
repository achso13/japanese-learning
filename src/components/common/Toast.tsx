import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { BOUNCY_SPRING } from '../../lib/motionPresets';

interface ToastProps {
  message: string | null;
  tone?: 'info' | 'success' | 'error';
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, tone = 'info', onClose }) => {
  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(onClose, 3600);
    return () => window.clearTimeout(t);
  }, [message, onClose]);

  const icon =
    tone === 'success' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-matcha)]" />
    ) : (
      <AlertCircle className="h-4 w-4 shrink-0 text-[var(--accent-beni)]" />
    );

  return (
    <div className="pointer-events-none fixed bottom-22 md:bottom-6 left-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2">
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            role="status"
            initial={{ opacity: 0, y: 32, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.92 }}
            transition={BOUNCY_SPRING}
            className="pointer-events-auto paper-card flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            {icon}
            <span className="flex-1 leading-snug">{message}</span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.85 }}
              onClick={onClose}
              className="rounded-xl p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
