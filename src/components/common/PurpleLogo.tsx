import { cn } from '@/utils/cn';

export function PurpleLogo({ collapsed = false, className }: { collapsed?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <img
        src="/brand-icon.png"
        alt="PURPLE"
        width={34}
        height={34}
        className="h-8.5 w-8.5 shrink-0 rounded-[10px] object-cover shadow-[0_4px_12px_rgba(123,44,255,0.28)]"
      />
      {!collapsed && (
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
            PURPLE
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Super Admin
          </span>
        </div>
      )}
    </div>
  );
}
