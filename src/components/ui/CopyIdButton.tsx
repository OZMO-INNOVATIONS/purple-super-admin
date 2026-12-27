import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useToast } from '@/app/providers/ToastProvider';

interface CopyIdButtonProps {
  /** Exact, untruncated database UUID to copy to clipboard. */
  value: string;
  label?: string;
  className?: string;
}

/**
 * Reusable subtle copy-to-clipboard icon button for Customer / User IDs.
 * Always copies the exact full UUID (never truncated) and shows a toast.
 */
export function CopyIdButton({ value, label = 'Customer ID', className = '' }: CopyIdButtonProps) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const fullId = String(value ?? '').trim();
    if (!fullId) return;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(fullId);
      } else {
        const el = document.createElement('textarea');
        el.value = fullId;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(el);
        if (!ok) throw new Error('Clipboard command failed');
      }
      setCopied(true);
      toast.success(`${label} copied`);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error('Copy failed', 'Unable to access clipboard. Please copy manually.');
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => void handleCopy(e)}
      title={`Copy ${label}`}
      aria-label={`Copy ${label}`}
      className={`inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--purple-primary)] ${className}`}
    >
      {copied ? (
        <Check className="h-3 w-3 text-emerald-600" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </button>
  );
}
