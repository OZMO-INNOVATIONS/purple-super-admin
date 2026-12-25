import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Download, RefreshCw, Search } from 'lucide-react';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AccountStatus, AdminUserListItem } from '@/types/api';
import { exportRowsToCsv, formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 25;

const STATUS_OPTIONS: Array<{ value: AccountStatus | ''; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'pending_verification', label: 'Pending verification' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'restricted', label: 'Restricted' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'banned', label: 'Banned' },
  { value: 'deleted', label: 'Deleted' },
];

export function UsersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialStatus = (searchParams.get('status') as AccountStatus | '') ?? '';
  const initialSearch = searchParams.get('search') ?? '';

  const [status, setStatus] = useState<AccountStatus | ''>(initialStatus);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (status) next.set('status', status);
    if (search) next.set('search', search);
    setSearchParams(next, { replace: true });
  }, [status, search, setSearchParams]);

  const usersQuery = useQuery({
    queryKey: ['users', { status, search, limit: PAGE_SIZE, offset }],
    queryFn: ({ signal }) =>
      adminApi.listUsers({ status: status || undefined, search: search || undefined, limit: PAGE_SIZE, offset }, signal),
  });

  const columns = useMemo<ColumnDef<AdminUserListItem, unknown>[]>(
    () => [
      {
        accessorKey: 'display_name',
        header: 'User',
        cell: ({ row }) => {
          const u = row.original;
          const label = u.display_name || u.full_name || u.email || u.phone || truncateId(u.id);
          return (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-medium text-[var(--text-primary)]">{label}</span>
                {u.is_verified && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--purple-primary)]" />
                )}
              </div>
              <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">{truncateId(u.id, 12)}</p>
            </div>
          );
        },
      },
      {
        accessorKey: 'email',
        header: 'Contact',
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="text-[var(--text-primary)]">{row.original.email || '—'}</p>
            <p className="text-[var(--text-muted)]">{row.original.phone || '—'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'account_status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.account_status} />,
      },
      {
        accessorKey: 'city',
        header: 'Location',
        cell: ({ row }) => {
          const parts = [row.original.city, row.original.state].filter(Boolean);
          return <span className="text-xs text-[var(--text-secondary)]">{parts.join(', ') || '—'}</span>;
        },
      },
      {
        accessorKey: 'created_at',
        header: 'Joined',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-[var(--text-secondary)]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              variant="ghost"
              size="xs"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/super-admin/users/${row.original.id}`);
              }}
            >
              Inspect
            </Button>
          </div>
        ),
      },
    ],
    [navigate],
  );

  const users = usersQuery.data?.data ?? [];
  const total = usersQuery.data?.meta?.total;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users"
        description="Server-side search, filtering, account inspection, and moderation enforcement."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={users.length === 0}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() =>
                exportRowsToCsv(
                  'purple-users-page',
                  users.map((u) => ({
                    id: u.id,
                    email: u.email ?? '',
                    phone: u.phone ?? '',
                    display_name: u.display_name ?? '',
                    status: u.account_status,
                    verified: Boolean(u.is_verified),
                    created_at: u.created_at ?? '',
                  })),
                )
              }
            >
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={usersQuery.isFetching}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void usersQuery.refetch()}
            >
              Refresh
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by phone or email…"
            className="pl-9"
          />
        </div>
        <div className="w-full sm:w-52">
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as AccountStatus | '');
              setOffset(0);
            }}
            aria-label="Filter by account status"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {usersQuery.isError ? (
        <ErrorState
          title="Unable to load users"
          message={normalizeErrorMessage(usersQuery.error)}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : (
        <DataTable
          data={users}
          columns={columns}
          loading={usersQuery.isLoading}
          onRowClick={(row) => navigate(`/super-admin/users/${row.id}`)}
          emptyTitle="No matching users"
          emptyDescription="Try clearing your filters or searching by a different email/phone."
          pagination={{
            offset,
            limit: PAGE_SIZE,
            total,
            onOffsetChange: setOffset,
          }}
        />
      )}
    </div>
  );
}
