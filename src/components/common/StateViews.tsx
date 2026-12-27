import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export const LoadingCard: React.FC<{ label?: string }> = ({ label = 'Memuat materi...' }) => (
  <div className="paper-card rounded-2xl p-8 text-center">
    <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent-beni)]" />
    <p className="text-sm font-medium text-[var(--text-secondary)]">{label}</p>
  </div>
);

export const ErrorCard: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div className="paper-card rounded-2xl p-6 text-center">
    <AlertTriangle className="mx-auto mb-2.5 h-8 w-8 text-[var(--accent-beni)]" />
    <h3 className="text-base font-bold text-[var(--text-primary)]">Data gagal dimuat</h3>
    <p className="mt-1 text-sm text-[var(--text-secondary)]">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--accent-beni)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-beni-hover)] cursor-pointer"
      >
        <RotateCcw className="h-4 w-4" />
        Coba Lagi
      </button>
    )}
  </div>
);
