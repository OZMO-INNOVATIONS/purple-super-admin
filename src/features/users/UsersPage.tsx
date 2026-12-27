import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { DataTable } from '@/components/tables/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { Input } from '@/components/ui/Input';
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

function getInitials(label: string): string {
  const cleaned = label.replace(/^\+?\d+/, '').trim();
  if (!cleaned) return '#';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function normalizeStateName(raw?: string | null): string | null {
  if (!raw) return null;
  const t = raw.trim();
  if (!t) return null;
  return t.toLowerCase() === 'keralam' ? 'Kerala' : t;
}

function getAvatarTone(rawGender?: string | null): { bg: string; fg: string } {
  const g = (rawGender ?? '').toLowerCase();
  if (g === 'woman' || g === 'female') {
    return { bg: 'var(--purple-light)', fg: 'var(--purple-primary)' };
  }
  if (g === 'man' || g === 'male') {
    return { bg: 'rgba(59, 130, 246, 0.12)', fg: '#2563EB' };
  }
  return { bg: 'var(--bg-subtle)', fg: 'var(--text-secondary)' };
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
          const label =
            u.full_name ||
            u.display_name ||
            u.email ||
            u.phone ||
            u.phone_e164 ||
            truncateId(u.id);
          const tone = getAvatarTone(u.gender);
          const isUnnamed = !u.full_name && !u.display_name;

          return (
            <div className="flex min-w-[210px] items-center gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1 ring-[var(--border-default)]"
                style={{ backgroundColor: tone.bg, color: tone.fg }}
              >
                {getInitials(label)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`truncate text-sm font-semibold ${
                      isUnnamed
                        ? 'text-[var(--text-secondary)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {label}
                  </span>
                  {u.is_verified && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--purple-primary)]" />
                  )}
                  {u.age ? (
                    <span className="shrink-0 rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                      {u.age}
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
                  <span className="truncate">{truncateId(u.id, 10)}</span>
                  <CopyIdButton value={u.id} />
                </div>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'gender',
        header: 'Gender',
        cell: ({ row }) => {
          const { label, tone } = formatGenderLabel(row.original.gender);
          if (label === '—') {
            return (
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Unset
              </span>
            );
          }
          return <Badge tone={tone}>{label}</Badge>;
        },
      },
      {
        accessorKey: 'email',
        header: 'Contact',
        cell: ({ row }) => {
          const email = row.original.email;
          const phone = row.original.phone || row.original.phone_e164;
          return (
            <div className="min-w-[165px] space-y-1 text-xs">
              <div className="flex items-center gap-1.5 text-[var(--text-primary)]">
                <Mail className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate">{email || '—'}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Phone className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
                <span className="tabular-nums truncate">{phone || '—'}</span>
              </div>
            </div>
          );
        },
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
          const city = u.location_city ?? u.city;
          const state = normalizeStateName(u.location_state ?? u.state);
          const parts = [city, state].filter(Boolean);
          const isHidden = u.location_visibility === false;
          if (parts.length === 0) {
            return (
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <MapPin className="h-3 w-3 opacity-60" />
                No location
              </span>
            );
          }
          return (
            <div className="min-w-[160px] space-y-0.5 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: !u.has_location
                      ? 'var(--text-muted)'
                      : isHidden
                        ? 'var(--status-warning)'
                        : 'var(--status-success)',
                  }}
                />
                <span className="truncate">{parts.join(', ')}</span>
              </div>
              {u.location_updated_at && (
                <p className="pl-3.5 text-[10.5px] text-[var(--text-muted)]">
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
          <span className="tabular-nums whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/super-admin/users/${row.original.id}`);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--purple-primary)] hover:bg-[var(--purple-light)] hover:text-[var(--purple-primary)]"
            >
              Inspect
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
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

      {/* Gender Breakdown Summary Cards (with crisp skeletons on initial load) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setGender('');
            setOffset(0);
          }}
          className={`surface-card surface-card-hover flex cursor-pointer items-center justify-between p-4 text-left ${
            gender === '' ? 'ring-2 ring-[var(--purple-primary)]' : ''
          }`}
        >
          <div>
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Total Users</p>
            {usersQuery.isLoading ? (
              <div className="mt-2 h-7 w-12 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
            ) : (
              <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">
                {gb ? gb.men + gb.women + gb.non_binary + gb.other + gb.unspecified : 0}
              </p>
            )}
          </div>
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
          >
            <Users className="h-4.5 w-4.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setGender(gender === 'man' ? '' : 'man');
            setOffset(0);
          }}
          className={`surface-card surface-card-hover flex cursor-pointer items-center justify-between p-4 text-left ${
            gender === 'man' ? 'ring-2 ring-blue-500' : ''
          }`}
        >
          <div>
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Boys / Men</p>
            {usersQuery.isLoading ? (
              <div className="mt-2 h-7 w-10 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
            ) : (
              <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">
                {gb ? gb.men : 0}
              </p>
            )}
          </div>
          <Badge tone="info">Men</Badge>
        </button>

        <button
          type="button"
          onClick={() => {
            setGender(gender === 'woman' ? '' : 'woman');
            setOffset(0);
          }}
          className={`surface-card surface-card-hover flex cursor-pointer items-center justify-between p-4 text-left ${
            gender === 'woman' ? 'ring-2 ring-[var(--purple-primary)]' : ''
          }`}
        >
          <div>
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Girls / Women</p>
            {usersQuery.isLoading ? (
              <div className="mt-2 h-7 w-10 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
            ) : (
              <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">
                {gb ? gb.women : 0}
              </p>
            )}
          </div>
          <Badge tone="purple">Women</Badge>
        </button>

        <div className="surface-card flex items-center justify-between p-4">
          <div>
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Other / Unset</p>
            {usersQuery.isLoading ? (
              <div className="mt-2 h-7 w-10 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
            ) : (
              <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">
                {gb ? gb.non_binary + gb.other + gb.unspecified : 0}
              </p>
            )}
          </div>
          <Badge tone="neutral">Other</Badge>
        </div>
      </div>

      {/* Filter Bar with polished custom-chevron dropdowns */}
      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, phone or email…"
            className="h-10 rounded-xl pl-10"
          />
        </div>

        <div className="relative w-full sm:w-44">
          <select
            value={gender}
            onChange={(e) => {
              setGender(e.target.value);
              setOffset(0);
            }}
            aria-label="Filter by gender"
            className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] pl-3.5 pr-9 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] focus:border-[var(--purple-primary)] focus:outline-none"
          >
            {GENDER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
        </div>

        <div className="relative w-full sm:w-48">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as AccountStatus | '');
              setOffset(0);
            }}
            aria-label="Filter by account status"
            className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] pl-3.5 pr-9 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] focus:border-[var(--purple-primary)] focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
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
