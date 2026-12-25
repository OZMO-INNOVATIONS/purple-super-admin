import { cn } from '@/utils/cn';

export function PurpleLogo({ collapsed = false, className }: { collapsed?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--purple-primary)] text-white shadow-[0_1px_3px_rgba(109,66,216,0.35)]">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
          <path
            d="M7 18V6h5.5a4 4 0 0 1 0 8H7"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17" cy="17" r="2" fill="currentColor" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            PURPLE
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Super Admin
          </span>
        </div>
      )}
    </div>
  );
}
