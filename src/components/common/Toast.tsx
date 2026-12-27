import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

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

  if (!message) return null;

  const icon =
    tone === 'success' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-matcha)]" />
    ) : (
      <AlertCircle className="h-4 w-4 shrink-0 text-[var(--accent-beni)]" />
    );

  return (
    <div className="fixed bottom-20 md:bottom-6 left-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2">
      <div
        role="status"
        className="paper-card flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium text-[var(--text-primary)]"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        {icon}
        <span className="flex-1 leading-snug">{message}</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          aria-label="Tutup notifikasi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
