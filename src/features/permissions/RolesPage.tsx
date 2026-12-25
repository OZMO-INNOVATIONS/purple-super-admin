import { useQuery } from '@tanstack/react-query';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { RoleBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/States';
import { ROLE_DESCRIPTIONS } from '@/constants/permissions';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';

export function RolesPage() {
  const query = useQuery({
    queryKey: ['roles'],
    queryFn: ({ signal }) => adminApi.listRoles(signal).then((r) => r.data),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roles & RBAC Permissions"
        description="Canonical backend role definitions and permission arrays fetched from GET /admin/roles."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={query.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void query.refetch()}
          >
            Refresh
          </Button>
        }
      />

      {query.isError ? (
        <ErrorState message={normalizeErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          ))}
        </div>
      ) : !query.data || query.data.length === 0 ? (
        <div className="surface-card">
          <EmptyState title="No roles returned" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {query.data.map((role) => (
            <div key={role.id} className="surface-card p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--purple-primary)]" />
                  <RoleBadge role={role.code} />
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">{role.code}</span>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {role.description || ROLE_DESCRIPTIONS[role.code] || 'Custom administrator role.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border-default)] pt-3">
                {(role.permissions ?? []).map((perm) => (
                  <code
                    key={perm}
                    className="rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-primary)]"
                  >
                    {perm}
                  </code>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
