import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (options: Omit<ToastItem, 'id'>) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (options: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { ...options, id }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss],
  );

  const success = useCallback(
    (title: string, description?: string) => toast({ title, description, variant: 'success' }),
    [toast],
  );
  const error = useCallback(
    (title: string, description?: string) => toast({ title, description, variant: 'error' }),
    [toast],
  );
  const info = useCallback(
    (title: string, description?: string) => toast({ title, description, variant: 'info' }),
    [toast],
  );

  return (
    <ToastContext.Provider value={{ toast, success, error, info }}>
      {children}
      <div
        className="pointer-events-none fixed bottom-5 left-1/2 z-[120] flex w-full max-w-md -translate-x-1/2 flex-col gap-2.5 px-4 sm:left-auto sm:right-5 sm:translate-x-0 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const accent =
            item.variant === 'success'
              ? 'var(--status-success)'
              : item.variant === 'error'
                ? 'var(--status-danger)'
                : item.variant === 'warning'
                  ? 'var(--status-warning)'
                  : 'var(--purple-primary)';

          const iconBg =
            item.variant === 'success'
              ? 'var(--status-success-bg)'
              : item.variant === 'error'
                ? 'var(--status-danger-bg)'
                : item.variant === 'warning'
                  ? 'var(--status-warning-bg)'
                  : 'var(--purple-light)';

          return (
            <div
              key={item.id}
              role="status"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-md)',
              }}
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 transition-all"
            >
              <span
                style={{ backgroundColor: iconBg, color: accent }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              >
                {item.variant === 'success' && <CheckCircle2 className="h-4 w-4" />}
                {(item.variant === 'error' || item.variant === 'warning') && (
                  <AlertCircle className="h-4 w-4" />
                )}
                {item.variant === 'info' && <Info className="h-4 w-4" />}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
