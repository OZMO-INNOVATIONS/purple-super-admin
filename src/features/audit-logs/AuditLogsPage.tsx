import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, RefreshCw, Search } from 'lucide-react';
import { DataTable } from '@/components/tables/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DetailDrawer } from '@/components/ui/Modal';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AuditLogItem } from '@/types/api';
import { exportRowsToCsv, formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 30;

export function AuditLogsPage() {
  const [actionInput, setActionInput] = useState('');
  const [resourceInput, setResourceInput] = useState('');
  const [action, setAction] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<AuditLogItem | null>(null);

  const query = useQuery({
    queryKey: ['audit-logs', { action, resourceType, offset }],
    queryFn: ({ signal }) =>
      adminApi.listAuditLogs(
        {
          action: action || undefined,
          resource_type: resourceType || undefined,
          limit: PAGE_SIZE,
          offset,
        },
        signal,
      ),
  });

  const columns = useMemo<ColumnDef<AuditLogItem, unknown>[]>(
    () => [
      {
        accessorKey: 'action',
        header: 'Action',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium text-[var(--text-primary)]">
            {row.original.action}
          </span>
        ),
      },
      {
        accessorKey: 'resource_type',
        header: 'Resource',
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Badge tone="neutral">{row.original.resource_type || 'system'}</Badge>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {truncateId(row.original.resource_id, 8)}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'actor_user_id',
        header: 'Actor',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {truncateId(row.original.actor_user_id, 10)}
          </span>
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Timestamp',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-[var(--text-secondary)]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
    ],
    [],
  );

  const logs = query.data?.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Immutable Audit Logs"
        description="Append-only security record of every privileged mutation executed through the admin Edge Function."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={logs.length === 0}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() =>
                exportRowsToCsv(
                  'purple-audit-logs',
                  logs.map((l) => ({
                    id: l.id,
                    action: l.action,
                    resource_type: l.resource_type ?? '',
                    resource_id: l.resource_id ?? '',
                    actor_user_id: l.actor_user_id ?? '',
                    request_id: l.request_id ?? '',
                    created_at: l.created_at ?? '',
                  })),
                )
              }
            >
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={query.isFetching}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void query.refetch()}
            >
              Refresh
            </Button>
          </>
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setAction(actionInput.trim());
          setResourceType(resourceInput.trim());
          setOffset(0);
        }}
        className="surface-card flex flex-col gap-2.5 p-3.5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            value={actionInput}
            onChange={(e) => setActionInput(e.target.value)}
            placeholder="Filter by action (e.g. user.ban)…"
            className="pl-9 font-mono text-xs"
          />
        </div>
        <Input
          value={resourceInput}
          onChange={(e) => setResourceInput(e.target.value)}
          placeholder="Resource type (e.g. report)"
          className="font-mono text-xs sm:w-52"
        />
        <Button type="submit" variant="primary" size="md">
          Filter
        </Button>
      </form>

      {query.isError ? (
        <ErrorState message={normalizeErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <DataTable
          data={logs}
          columns={columns}
          loading={query.isLoading}
          onRowClick={setSelected}
          emptyTitle="No audit logs matched"
          pagination={{ offset, limit: PAGE_SIZE, total: query.data?.meta?.total, onOffsetChange: setOffset }}
        />
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Audit Event Inspector"
        subtitle={selected?.id ?? ''}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4">
              <div>
                <dt className="text-[var(--text-muted)]">Action</dt>
                <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">{selected.action}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Timestamp</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">{formatDateTime(selected.created_at)}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Actor UUID</dt>
                <dd className="mt-0.5 break-all font-mono text-[var(--text-primary)]">{selected.actor_user_id || '—'}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Request ID</dt>
                <dd className="mt-0.5 break-all font-mono text-[var(--text-primary)]">{selected.request_id || '—'}</dd>
              </div>
            </dl>
            <div>
              <h3 className="mb-1.5 font-semibold text-[var(--text-primary)]">Full Event Payload</h3>
              <pre className="max-h-[420px] overflow-auto rounded-xl bg-[var(--bg-canvas)] p-4 font-mono text-[11px] text-[var(--text-secondary)]">
                {JSON.stringify(selected, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
