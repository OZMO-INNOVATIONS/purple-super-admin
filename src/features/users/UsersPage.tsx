import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Download, RefreshCw, Search, Users } from 'lucide-react';
import { DataTable } from '@/components/tables/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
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

const GENDER_OPTIONS = [
  { value: '', label: 'All genders' },
  { value: 'man', label: 'Boys / Men' },
  { value: 'woman', label: 'Girls / Women' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'other', label: 'Other' },
];

function formatGenderLabel(raw?: string | null): { label: string; tone: 'purple' | 'info' | 'neutral' } {
  const g = (raw ?? '').toLowerCase();
  if (g === 'man' || g === 'male') return { label: 'Boy / Man', tone: 'info' };
  if (g === 'woman' || g === 'female') return { label: 'Girl / Woman', tone: 'purple' };
  if (g === 'non_binary') return { label: 'Non-binary', tone: 'neutral' };
  if (g === 'other') return { label: 'Other', tone: 'neutral' };
  return { label: '—', tone: 'neutral' };
}

export function UsersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialStatus = (searchParams.get('status') as AccountStatus | '') ?? '';
  const initialGender = searchParams.get('gender') ?? '';
  const initialSearch = searchParams.get('search') ?? '';

  const [status, setStatus] = useState<AccountStatus | ''>(initialStatus);
  const [gender, setGender] = useState<string>(initialGender);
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
    if (gender) next.set('gender', gender);
    if (search) next.set('search', search);
    setSearchParams(next, { replace: true });
  }, [status, gender, search, setSearchParams]);

  const usersQuery = useQuery({
    queryKey: ['users', { status, gender, search, limit: PAGE_SIZE, offset }],
    refetchInterval: 15_000,
    queryFn: ({ signal }) =>
      adminApi.listUsers(
        {
          status: status || undefined,
          gender: gender || undefined,
          search: search || undefined,
          limit: PAGE_SIZE,
          offset,
        },
        signal,
      ),
  });

  const columns = useMemo<ColumnDef<AdminUserListItem, unknown>[]>(
    () => [
      {
        accessorKey: 'full_name',
        header: 'User',
        cell: ({ row }) => {
          const u = row.original;
          const label = u.full_name || u.display_name || u.email || u.phone || u.phone_e164 || truncateId(u.id);
          return (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-semibold text-[var(--text-primary)]">{label}</span>
                {u.is_verified && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--purple-primary)]" />
                )}
              </div>
              <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                {u.age ? `${u.age} yrs · ` : ''}
                {truncateId(u.id, 10)}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: 'gender',
        header: 'Gender',
        cell: ({ row }) => {
          const { label, tone } = formatGenderLabel(row.original.gender);
          if (label === '—') return <span className="text-xs text-[var(--text-muted)]">—</span>;
          return <Badge tone={tone}>{label}</Badge>;
        },
      },
      {
        accessorKey: 'email',
        header: 'Contact',
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="text-[var(--text-primary)]">{row.original.email || '—'}</p>
            <p className="text-[var(--text-muted)]">{row.original.phone || row.original.phone_e164 || '—'}</p>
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
          const u = row.original;
          const parts = [u.location_city ?? u.city, u.location_state ?? u.state].filter(Boolean);
          const isHidden = u.location_visibility === false;
          return (
            <div className="text-xs">
              <div className="flex items-center gap-1.5 text-[var(--text-primary)]">
                {u.has_location && (
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      isHidden ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />
                )}
                <span>{parts.join(', ') || '—'}</span>
              </div>
              {u.location_updated_at && (
                <p className="text-[10px] text-[var(--text-muted)]">
                  {isHidden ? 'Hidden · ' : ''}
                  {formatDateTime(u.location_updated_at)}
                </p>
              )}
            </div>
          );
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
  const gb = usersQuery.data?.meta?.gender_breakdown;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users"
        description="Search by name, phone or email, filter by gender and status, and inspect full user profiles."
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
                    full_name: u.full_name ?? '',
                    gender: u.gender ?? '',
                    age: u.age ?? '',
                    email: u.email ?? '',
                    phone: u.phone ?? u.phone_e164 ?? '',
                    status: u.account_status,
                    city: u.city ?? '',
                    state: u.state ?? '',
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

      {/* Gender Breakdown Summary Cards (click to filter) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setGender('');
            setOffset(0);
          }}
          className={`surface-card flex cursor-pointer items-center justify-between p-4 text-left transition ${
            gender === '' ? 'ring-2 ring-[var(--purple-primary)]' : 'hover:border-[var(--border-strong)]'
          }`}
        >
          <div>
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Total Users</p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">
              {gb ? gb.men + gb.women + gb.non_binary + gb.other + gb.unspecified : '—'}
            </p>
          </div>
          <Users className="h-5 w-5 text-[var(--text-muted)]" />
        </button>

        <button
          type="button"
          onClick={() => {
            setGender(gender === 'man' ? '' : 'man');
            setOffset(0);
          }}
          className={`surface-card flex cursor-pointer items-center justify-between p-4 text-left transition ${
            gender === 'man' ? 'ring-2 ring-blue-500' : 'hover:border-[var(--border-strong)]'
          }`}
        >
          <div>
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Boys / Men</p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">
              {gb ? gb.men : '—'}
            </p>
          </div>
          <Badge tone="info">Men</Badge>
        </button>

        <button
          type="button"
          onClick={() => {
            setGender(gender === 'woman' ? '' : 'woman');
            setOffset(0);
          }}
          className={`surface-card flex cursor-pointer items-center justify-between p-4 text-left transition ${
            gender === 'woman' ? 'ring-2 ring-[var(--purple-primary)]' : 'hover:border-[var(--border-strong)]'
          }`}
        >
          <div>
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Girls / Women</p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">
              {gb ? gb.women : '—'}
            </p>
          </div>
          <Badge tone="purple">Women</Badge>
        </button>

        <div className="surface-card flex items-center justify-between p-4">
          <div>
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Other / No Profile</p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">
              {gb ? gb.non_binary + gb.other + gb.unspecified : '—'}
            </p>
          </div>
          <Badge tone="neutral">Other</Badge>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, phone or email…"
            className="pl-9"
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            value={gender}
            onChange={(e) => {
              setGender(e.target.value);
              setOffset(0);
            }}
            aria-label="Filter by gender"
          >
            {GENDER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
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
          emptyDescription="Try clearing your filters or searching by a different name, email or phone."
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
