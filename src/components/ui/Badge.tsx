import React from 'react';
import { cn } from '@/utils/cn';
import { ROLE_COLORS, ROLE_LABELS } from '@/constants/permissions';
import type { AdminRoleCode } from '@/types/api';

type BadgeTone = 'neutral' | 'purple' | 'success' | 'warning' | 'danger' | 'info';

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}

const toneStyles: Record<BadgeTone, string> = {
  neutral:
    'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-default)]',
  purple:
    'bg-[var(--purple-light)] text-[var(--purple-dark)] dark:text-[#C5B0FF] border-[#DDD2FF] dark:border-[#3D2E66]',
  success:
    'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[#BBE7D7] dark:border-[#1D4A3B]',
  warning:
    'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[#F5DFB0] dark:border-[#4A381B]',
  danger:
    'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[#F3C2C7] dark:border-[#55232A]',
  info:
    'bg-[var(--status-info-bg)] text-[var(--status-info)] border-[#C7D2FE] dark:border-[#2E3461]',
};

const dotColors: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--text-muted)]',
  purple: 'bg-[var(--purple-primary)]',
  success: 'bg-[var(--status-success)]',
  warning: 'bg-[var(--status-warning)]',
  danger: 'bg-[var(--status-danger)]',
  info: 'bg-[var(--status-info)]',
};

export function Badge({ children, tone = 'neutral', dot = false, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize leading-4 whitespace-nowrap',
        toneStyles[tone],
        className,
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dotColors[tone])} />}
      {children}
    </span>
  );
}

export function statusTone(status: string | null | undefined): BadgeTone {
  const s = (status ?? '').toLowerCase();
  if (['active', 'approved', 'verified', 'valid', 'captured', 'succeeded', 'success', 'paid', 'enabled'].includes(s)) {
    return 'success';
  }
  if (['pending', 'pending_verification', 'onboarding', 'under_review', 'processing', 'submitted', 'resubmission_required', 'restricted', 'partially_refunded'].includes(s)) {
    return 'warning';
  }
  if (['banned', 'suspended', 'rejected', 'abusive', 'failed', 'revoked', 'error', 'disabled'].includes(s)) {
    return 'danger';
  }
  if (['refunded', 'cancelled', 'expired', 'duplicate', 'dismissed'].includes(s)) {
    return 'neutral';
  }
  return 'info';
}

export function StatusBadge({ status, dot = true }: { status: string | null | undefined; dot?: boolean }) {
  const label = (status ?? 'unknown').replace(/_/g, ' ');
  return (
    <Badge tone={statusTone(status)} dot={dot}>
      {label}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: AdminRoleCode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        ROLE_COLORS[role] ?? ROLE_COLORS.support_staff,
      )}
    >
      {ROLE_LABELS[role] ?? role}
    </span>
  );
}
