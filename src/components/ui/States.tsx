import React from 'react';
import { AlertTriangle, Inbox, Info, RefreshCw, ShieldAlert } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Button';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}

export function PageHeader({ title, description, actions, badge }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: 'default' | 'purple' | 'success' | 'warning' | 'danger';
  loading?: boolean;
  onClick?: () => void;
}

const kpiIconStyles = {
  default: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  purple: 'bg-[var(--purple-light)] text-[var(--purple-primary)]',
  success: 'bg-[var(--status-success-bg)] text-[var(--status-success)]',
  warning: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  danger: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
};

export function KpiCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'default',
  loading = false,
  onClick,
}: KpiCardProps) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'surface-card flex flex-col p-4 text-left',
        onClick && 'surface-card-hover cursor-pointer',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
        {Icon && (
          <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', kpiIconStyles[tone])}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-2.5 h-7 w-24 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
      ) : (
        <p className="tabular-nums mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {value}
        </p>
      )}
      {sublabel && (
        <p className="mt-1 text-xs text-[var(--text-muted)]">{sublabel}</p>
      )}
    </Tag>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-medium text-[var(--text-primary)]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="surface-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRetry}
        >
          Retry
        </Button>
      )}
    </div>
  );
}

export function AccessDeniedState({ requiredPermission }: { requiredPermission?: string }) {
  return (
    <div className="surface-card flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
        <ShieldAlert className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">Access Restricted</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
        Your assigned administrator role does not have permission to view this module.
        {requiredPermission ? ` Required permission: ${requiredPermission}.` : ''}
      </p>
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-[var(--border-default)]">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: cols }).map((__, colIdx) => (
            <div
              key={colIdx}
              className={cn(
                'h-4 animate-pulse rounded bg-[var(--bg-subtle)]',
                colIdx === 0 ? 'w-36' : 'flex-1',
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function BackendGapBanner({
  title = 'Extended Backend Endpoint Not Yet Exposed',
  description,
  missingEndpoints,
}: {
  title?: string;
  description: string;
  missingEndpoints?: string[];
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#DDD2FF] bg-[var(--purple-light)]/60 p-4 dark:border-[#3D2E66]">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--purple-primary)]" />
      <div className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
        <p className="font-semibold text-[var(--text-primary)]">{title}</p>
        <p className="mt-0.5">{description}</p>
        {missingEndpoints && missingEndpoints.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {missingEndpoints.map((ep) => (
              <code
                key={ep}
                className="rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--text-primary)]"
              >
                {ep}
              </code>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
