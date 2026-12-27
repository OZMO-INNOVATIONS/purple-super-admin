import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { RefreshCw, Search } from 'lucide-react';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { Input } from '@/components/ui/Input';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { ModerationActionItem } from '@/types/api';
import { formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 30;

export function ModerationPage() {
  const [targetUserInput, setTargetUserInput] = useState('');
  const [targetUserId, setTargetUserId] = useState('');
  const [offset, setOffset] = useState(0);

  const query = useQuery({
    queryKey: ['moderation-actions', { targetUserId, offset }],
    queryFn: ({ signal }) =>
      adminApi.listModerationActions(
        { target_user_id: targetUserId || undefined, limit: PAGE_SIZE, offset },
        signal,
      ),
  });

  const columns = useMemo<ColumnDef<ModerationActionItem, unknown>[]>(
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
        accessorKey: 'target_user_id',
        header: 'Target User',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link
              to={`/super-admin/users/${row.original.target_user_id}`}
              className="font-mono text-xs text-[var(--purple-primary)] hover:underline"
            >
              {truncateId(row.original.target_user_id, 12)}
            </Link>
            <CopyIdButton value={row.original.target_user_id} />
          </div>
        ),
      },
      {
        accessorKey: 'new_status',
        header: 'Status Change',
        cell: ({ row }) =>
          row.original.new_status ? <StatusBadge status={row.original.new_status} /> : '—',
      },
      {
        accessorKey: 'reason',
        header: 'Reason',
        cell: ({ row }) => (
          <p className="max-w-sm truncate text-xs text-[var(--text-secondary)]">
            {row.original.reason || '—'}
          </p>
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Recorded',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-[var(--text-secondary)]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Moderation History"
        description="Immutable log of bans, unbans, suspensions, restrictions, and automated 3-report enforcement actions."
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

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setTargetUserId(targetUserInput.trim());
          setOffset(0);
        }}
        className="surface-card flex gap-2 p-3.5"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            value={targetUserInput}
            onChange={(e) => setTargetUserInput(e.target.value)}
            placeholder="Filter by target user UUID…"
            className="pl-9 font-mono text-xs"
          />
        </div>
        <Button type="submit" variant="primary" size="md">
          Filter
        </Button>
        {targetUserId && (
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setTargetUserInput('');
              setTargetUserId('');
              setOffset(0);
            }}
          >
            Clear
          </Button>
        )}
      </form>

      {query.isError ? (
        <ErrorState
          title="Unable to load moderation history"
          message={normalizeErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <DataTable
          data={query.data?.data ?? []}
          columns={columns}
          loading={query.isLoading}
          emptyTitle="No moderation events"
          pagination={{ offset, limit: PAGE_SIZE, total: query.data?.meta?.total, onOffsetChange: setOffset }}
        />
      )}
    </div>
  );
}
