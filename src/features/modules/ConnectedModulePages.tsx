import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Compass,
  Database,
  Download,
  Flag,
  HardDrive,
  HeartHandshake,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  Smartphone,
  Video,
  XCircle,
} from 'lucide-react';
import { useToast } from '@/app/providers/ToastProvider';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, KpiCard, PageHeader } from '@/components/ui/States';
import { env } from '@/constants/env';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import { formatCurrencyMinor, formatDateTime, formatNumber, truncateId } from '@/utils/format';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// ---------------------------------------------------------------------------
// 1. Analytics & Reporting (LIVE)
// ---------------------------------------------------------------------------
export function AnalyticsPage() {
  const toast = useToast();
  const [days, setDays] = useState<7 | 14 | 30 | 90>(30);
  const [months, setMonths] = useState<3 | 6 | 12>(6);
  const [exporting, setExporting] = useState(false);

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: ({ signal }) => adminApi.analyticsSummary(signal).then((r) => r.data),
  });
  const tsQuery = useQuery({
    queryKey: ['analytics', 'timeseries', days],
    queryFn: ({ signal }) => adminApi.analyticsTimeseries(days, signal).then((r) => r.data),
  });
  const retQuery = useQuery({
    queryKey: ['analytics', 'retention'],
    queryFn: ({ signal }) => adminApi.analyticsRetention(signal).then((r) => r.data),
  });
  const revQuery = useQuery({
    queryKey: ['analytics', 'revenue', months],
    queryFn: ({ signal }) => adminApi.analyticsRevenue(months, signal).then((r) => r.data),
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await adminApi.analyticsExport(days);
      const blob = new Blob([res.data.csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.data.filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Report exported', res.data.filename);
    } catch (err) {
      toast.error('Export failed', normalizeErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const s = summaryQuery.data;
  const ret = retQuery.data;
  const rev = revQuery.data;
  const ts = tsQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reporting"
        description="Live growth, retention, engagement, and revenue metrics directly from Supabase PostgreSQL."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5">
              {([7, 14, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    days === d
                      ? 'bg-[var(--purple-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              loading={exporting}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => void handleExport()}
            >
              Export CSV
            </Button>
          </div>
        }
      />

      {summaryQuery.isError ? (
        <ErrorState message={normalizeErrorMessage(summaryQuery.error)} onRetry={() => void summaryQuery.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Active Users"
              value={formatNumber(s?.active_users)}
              sublabel={ret ? `Total: ${formatNumber(ret.total_users)}` : undefined}
              loading={summaryQuery.isLoading}
              tone="purple"
            />
            <KpiCard
              label="DAU / WAU / MAU"
              value={ret ? `${ret.dau} / ${ret.wau} / ${ret.mau}` : '—'}
              sublabel={ret ? `Stickiness: ${ret.dau_mau_ratio_pct}%` : undefined}
              loading={retQuery.isLoading}
              tone="success"
            />
            <KpiCard
              label="Net Revenue"
              value={rev ? formatCurrencyMinor(rev.net_revenue_minor, rev.currency) : '—'}
              sublabel={rev ? `${rev.captured_payments} captured · ${rev.months}m` : undefined}
              loading={revQuery.isLoading}
              tone="purple"
            />
            <KpiCard
              label="Verified / Onboarded"
              value={ret ? `${ret.verification_rate_pct}% / ${ret.onboarding_completion_pct}%` : '—'}
              sublabel={ret ? `${ret.verified_users} verified accounts` : undefined}
              loading={retQuery.isLoading}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="surface-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">Daily Growth ({days}d)</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Signups ({ts?.totals.signups ?? 0}) · Matches ({ts?.totals.matches ?? 0}) · Messages ({ts?.totals.messages ?? 0})
                  </p>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={ts?.series ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={18} />
                    <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="messages" stroke="#7C3AED" fill="#7C3AED" fillOpacity={0.14} strokeWidth={2} name="Messages" />
                    <Area type="monotone" dataKey="matches" stroke="#10B981" fill="#10B981" fillOpacity={0.14} strokeWidth={2} name="Matches" />
                    <Area type="monotone" dataKey="signups" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.12} strokeWidth={2} name="Signups" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">Revenue & Refunds ({months}m)</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    ARPU {rev ? formatCurrencyMinor(rev.arpu_minor, rev.currency) : '—'} · ARPPU{' '}
                    {rev ? formatCurrencyMinor(rev.arppu_minor, rev.currency) : '—'}
                  </p>
                </div>
                <Select
                  value={String(months)}
                  onChange={(e) => setMonths(Number(e.target.value) as 3 | 6 | 12)}
                  className="h-8 w-24 text-xs"
                >
                  <option value="3">3 mo</option>
                  <option value="6">6 mo</option>
                  <option value="12">12 mo</option>
                </Select>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={(rev?.monthly ?? []).map((m) => ({
                      label: m.label,
                      gross: Math.round(m.gross_minor / 100),
                      refunds: Math.round(m.refund_minor / 100),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v: number) => `₹${v}`} />
                    <Bar dataKey="gross" fill="#7C3AED" radius={[4, 4, 0, 0]} name="Gross (INR)" />
                    <Bar dataKey="refunds" fill="#EF4444" radius={[4, 4, 0, 0]} name="Refunds (INR)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="surface-card p-5">
            <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">Account Status Breakdown</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {(ret?.status_breakdown ?? []).map((row) => (
                <div
                  key={row.status}
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3"
                >
                  <StatusBadge status={row.status} />
                  <p className="tabular-nums mt-2 text-xl font-bold text-[var(--text-primary)]">
                    {formatNumber(row.count)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Matching Operations (LIVE)
// ---------------------------------------------------------------------------
export function MatchingPage() {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [offset, setOffset] = useState(0);
  const PAGE_SIZE = 20;

  const statsQuery = useQuery({
    queryKey: ['matching', 'stats'],
    queryFn: ({ signal }) => adminApi.matchingStats(signal).then((r) => r.data),
  });
  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: ({ signal }) => adminApi.listPlans(signal).then((r) => r.data),
  });
  const historyQuery = useQuery({
    queryKey: ['matching', 'unmatches', statusFilter, offset],
    queryFn: ({ signal }) =>
      adminApi.listMatchingUnmatches({ status: statusFilter || undefined, limit: PAGE_SIZE, offset }, signal),
  });

  const st = statsQuery.data;
  const freePlan = plansQuery.data?.find((p) => (p.code ?? '').toLowerCase().includes('free'));
  const historyRows = historyQuery.data?.data ?? [];
  const totalHistory = historyQuery.data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matching Operations"
        description="Live match funnel, daily quota usage, and permanent historical match / unmatch records."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={statsQuery.isFetching}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => {
                void statsQuery.refetch();
                void historyQuery.refetch();
              }}
            >
              Refresh
            </Button>
            <Link to="/super-admin/plans">
              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                Configure plan limits
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Active Matches"
          value={formatNumber(st?.active_matches)}
          sublabel={st ? `${st.total_matches} total · ${st.match_rate_pct}% rate` : undefined}
          icon={HeartHandshake}
          tone="success"
          loading={statsQuery.isLoading}
        />
        <KpiCard
          label="Total Likes / Super"
          value={st ? `${formatNumber(st.total_likes)} / ${formatNumber(st.super_likes)}` : '—'}
          sublabel={st ? `${formatNumber(st.total_passes)} passes · ${st.total_user_blocks} blocks` : undefined}
          tone="purple"
          loading={statsQuery.isLoading}
        />
        <KpiCard
          label="Today's Actions (IST)"
          value={formatNumber(st?.today.total_actions)}
          sublabel={st ? `${st.today.users} active swipers · ${st.today_date}` : undefined}
          loading={statsQuery.isLoading}
        />
        <KpiCard
          label="Free Daily Limit"
          value={freePlan?.entitlements?.daily_matching_actions_limit ?? 20}
          sublabel={st ? `${st.unmatched_matches} unmatched · ${st.blocked_matches} blocked` : 'Actions / day'}
        />
      </div>

      <div className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Match & Unmatch History
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Permanent canonical-pair relationship history (rematch prevention audit).
            </p>
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setOffset(0);
            }}
            className="h-8 w-44 text-xs"
          >
            <option value="">Inactive (unmatched/blocked)</option>
            <option value="active">Active matches</option>
            <option value="unmatched">Unmatched</option>
            <option value="blocked">Blocked</option>
            <option value="cancelled">Cancelled</option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-2.5 font-medium">User A</th>
                <th className="px-4 py-2.5 font-medium">User B</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Action By</th>
                <th className="px-4 py-2.5 font-medium">Matched At</th>
                <th className="px-4 py-2.5 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {historyRows.map((m) => (
                <tr key={m.id} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3">
                    <Link
                      to={`/super-admin/users/${m.user_a_id}`}
                      className="font-medium text-[var(--purple-primary)] hover:underline"
                    >
                      {m.user_a?.full_name || truncateId(m.user_a_id, 10)}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/super-admin/users/${m.user_b_id}`}
                      className="font-medium text-[var(--purple-primary)] hover:underline"
                    >
                      {m.user_b?.full_name || truncateId(m.user_b_id, 10)}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={m.status} />
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    {m.actor?.full_name || (m.unmatched_by ? truncateId(m.unmatched_by, 8) : '—')}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[var(--text-secondary)]">
                    {formatDateTime(m.matched_at ?? undefined)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[var(--text-secondary)]">
                    {formatDateTime(m.unmatched_at ?? m.updated_at)}
                  </td>
                </tr>
              ))}
              {!historyQuery.isLoading && historyRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-[var(--text-secondary)]">
                    No match records match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border-default)] px-5 py-3 text-xs text-[var(--text-secondary)]">
          <span>
            Showing {historyRows.length === 0 ? 0 : offset + 1}–{offset + historyRows.length} of {formatNumber(totalHistory)}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="xs" disabled={offset <= 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
              Previous
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={offset + PAGE_SIZE >= totalHistory}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Discovery & GPS Location Health (LIVE)
// ---------------------------------------------------------------------------
export function DiscoveryPage() {
  const queryClient = useQueryClient();
  const healthQuery = useQuery({
    queryKey: ['location', 'health'],
    refetchInterval: 10_000,
    queryFn: ({ signal }) => adminApi.getLocationHealth(signal).then((r) => r.data),
  });
  const statsQuery = useQuery({
    queryKey: ['discovery', 'stats'],
    queryFn: ({ signal }) => adminApi.discoveryStats(signal).then((r) => r.data),
  });
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => adminApi.listSettings(signal).then((r) => r.data),
  });

  const updateSettingMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) =>
      adminApi.updateSetting(key, { value }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['location', 'health'] });
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
  });

  const h = healthQuery.data;
  const ds = statsQuery.data;
  const discoverySettings = (settingsQuery.data ?? []).filter((s) => {
    const k = s.key.toLowerCase();
    return k.includes('discovery') || k.includes('location') || k.includes('verification');
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discovery & GPS Location Health"
        description="Aggregate PostGIS metrics, pool analytics, and global radius controls. Exact GPS coordinates are never exposed."
        actions={
          <Link to="/super-admin/settings">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              All settings
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Users with GPS"
          value={formatNumber(h?.total_users_with_location)}
          loading={healthQuery.isLoading}
          tone="purple"
          sublabel={h?.last_location_update_at ? `Latest: ${formatDateTime(h.last_location_update_at)}` : 'No readings yet'}
        />
        <KpiCard
          label="Visible Nearby"
          value={formatNumber(h?.visible_users)}
          sublabel={ds ? `${ds.discovery_eligible} eligible profiles` : undefined}
          loading={healthQuery.isLoading}
          tone="success"
        />
        <KpiCard
          label="Verified Filter Users"
          value={formatNumber(ds?.verified_only_filter_users)}
          sublabel={ds ? `Avg age pref: ${ds.avg_min_age}–${ds.avg_max_age}` : undefined}
          loading={statsQuery.isLoading}
        />
        <KpiCard
          label="Stale Locations (>6h)"
          value={formatNumber(h?.stale_locations)}
          loading={healthQuery.isLoading}
          tone={(h?.stale_locations ?? 0) > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Discovery Pool Analytics */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">
            Search Radius Preferences
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ds?.radius_distribution ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} name="Users" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">Top Active Areas</h2>
          {(ds?.top_areas ?? []).length === 0 ? (
            <p className="py-12 text-center text-xs text-[var(--text-secondary)]">
              No city/state location readings available yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(ds?.top_areas ?? []).map((item) => (
                <div key={item.area} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">{item.area}</span>
                  <Badge tone="purple">{formatNumber(item.count)} users</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {h && (
        <div className="surface-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Global Location Controls</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Changes are audited and applied server-side across PostGIS discovery RPCs.
              </p>
            </div>
            <Button
              variant={h.settings.location_feature_enabled ? 'primary' : 'outline'}
              size="sm"
              loading={updateSettingMutation.isPending}
              onClick={() =>
                updateSettingMutation.mutate({
                  key: 'location_feature_enabled',
                  value: !h.settings.location_feature_enabled,
                })
              }
            >
              GPS Discovery: {h.settings.location_feature_enabled ? 'Enabled' : 'Disabled'}
            </Button>
          </div>
          <div className="flex flex-wrap gap-6 border-t border-[var(--border-default)] pt-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[var(--text-secondary)]">Default radius:</span>
              {[5, 7, 10, 25].map((km) => (
                <Button
                  key={km}
                  size="sm"
                  variant={h.settings.location_default_radius_km === km ? 'primary' : 'outline'}
                  onClick={() => updateSettingMutation.mutate({ key: 'location_default_radius_km', value: km })}
                >
                  {km} km
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[var(--text-secondary)]">Max radius:</span>
              {[25, 50, 100, 200].map((km) => (
                <Button
                  key={km}
                  size="sm"
                  variant={h.settings.location_max_radius_km === km ? 'primary' : 'outline'}
                  onClick={() => updateSettingMutation.mutate({ key: 'location_max_radius_km', value: km })}
                >
                  {km} km
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Recent Live Location Updates
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Live (10s)
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Reverse-geocoded city/state, GPS accuracy, visibility, and timestamp (no pinpoint coordinates).
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            loading={healthQuery.isFetching}
            onClick={() => void healthQuery.refetch()}
          >
            Refresh
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-2.5 font-medium">User</th>
                <th className="px-4 py-2.5 font-medium">City / State</th>
                <th className="px-4 py-2.5 font-medium">Visibility</th>
                <th className="px-4 py-2.5 font-medium">Accuracy</th>
                <th className="px-4 py-2.5 font-medium">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {(h?.recent_locations ?? []).map((item) => (
                <tr key={item.user_id} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3">
                    <Link
                      to={`/super-admin/users/${item.user_id}`}
                      className="font-semibold text-[var(--text-primary)] hover:text-[var(--purple-primary)]"
                    >
                      {item.full_name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--text-primary)]">
                    {[item.city, item.state].filter(Boolean).join(', ') || 'Unknown area'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.location_visibility ? 'active' : 'disabled'} />
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-secondary)]">
                    {item.accuracy_meters != null ? `±${Math.round(item.accuracy_meters)} m` : '—'}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    {formatDateTime(item.location_updated_at ?? undefined)}
                  </td>
                </tr>
              ))}
              {!healthQuery.isLoading && (h?.recent_locations ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-[var(--text-secondary)]">
                    No live GPS location updates received yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="surface-card divide-y divide-[var(--border-default)]">
        {discoverySettings.length === 0 ? (
          <div className="flex items-center gap-3 p-6 text-xs text-[var(--text-secondary)]">
            <Compass className="h-4 w-4 text-[var(--purple-primary)]" />
            <span>
              {settingsQuery.isLoading
                ? 'Loading discovery settings…'
                : 'No discovery/location keys returned yet. Manage all keys in Platform Settings.'}
            </span>
          </div>
        ) : (
          discoverySettings.map((setting) => (
            <div key={setting.key} className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--text-primary)]">{setting.key}</p>
                {setting.description && (
                  <p className="text-xs text-[var(--text-secondary)]">{setting.description}</p>
                )}
              </div>
              <code className="rounded border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-xs">
                {JSON.stringify(setting.value)}
              </code>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Messaging & WebRTC Call Monitor (LIVE)
// ---------------------------------------------------------------------------
export function MessagingPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'calls' | 'failures'>('calls');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: ({ signal }) => adminApi.listPlans(signal).then((r) => r.data),
  });
  const statsQuery = useQuery({
    queryKey: ['messaging', 'stats'],
    queryFn: ({ signal }) => adminApi.messagingStats(signal).then((r) => r.data),
  });
  const callsQuery = useQuery({
    queryKey: ['admin-calls', flaggedOnly],
    queryFn: ({ signal }) =>
      adminApi.listCalls({ flagged: flaggedOnly, limit: 50, offset: 0 }, signal).then((r) => r.data),
  });
  const failuresQuery = useQuery({
    queryKey: ['messaging', 'delivery-failures'],
    enabled: tab === 'failures',
    queryFn: ({ signal }) => adminApi.messagingDeliveryFailures({ limit: 30, offset: 0 }, signal).then((r) => r.data),
  });

  const flagMutation = useMutation({
    mutationFn: ({ id, nextFlag }: { id: string; nextFlag: boolean }) =>
      adminApi.flagCall(id, {
        reported_flag: nextFlag,
        reason: nextFlag ? 'Flagged by admin from call monitor' : 'Flag cleared after review',
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-calls'] }),
  });

  const freePlan = plansQuery.data?.find((p) => (p.code ?? '').toLowerCase().includes('free'));
  const ms = statsQuery.data;
  const calls = callsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messaging & WebRTC Call Monitor"
        description="Live chat telemetry, voice note usage, delivery metadata, and 1-to-1 WebRTC call abuse controls. Zero private message bodies or recordings are exposed."
        actions={
          <Link to="/super-admin/plans">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Edit quotas
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Messages"
          value={formatNumber(ms?.total_messages)}
          sublabel={ms ? `${ms.active_conversations}/${ms.total_conversations} active chats` : undefined}
          icon={MessageSquare}
          tone="purple"
          loading={statsQuery.isLoading}
        />
        <KpiCard
          label="Today's Texts / Media"
          value={ms ? `${ms.today.text_messages_sent} / ${ms.today.media_messages_sent}` : '—'}
          sublabel={ms ? `${ms.today.active_senders} senders · ${ms.today_date}` : undefined}
          loading={statsQuery.isLoading}
        />
        <KpiCard
          label="Voice Notes"
          value={formatNumber(ms?.voice_messages.count)}
          sublabel={
            ms
              ? `${Math.round(ms.voice_messages.total_duration_seconds)}s · ${formatBytes(ms.voice_messages.total_bytes)}`
              : undefined
          }
          loading={statsQuery.isLoading}
        />
        <KpiCard
          label="Free Limit / Calls"
          value={`${freePlan?.entitlements?.daily_message_recipients_limit ?? 3}×${freePlan?.entitlements?.daily_text_messages_per_recipient ?? 3}`}
          sublabel={ms ? `${ms.calls.total} calls · ${ms.calls.flagged} flagged` : undefined}
          icon={PhoneCall}
          tone={(ms?.calls.flagged ?? 0) > 0 ? 'danger' : 'success'}
        />
      </div>

      {/* Message type chart */}
      {ms && (
        <div className="surface-card p-5">
          <h2 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
            Messages by Type
          </h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ms.by_type}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} name="Messages" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Tabs: Calls vs Delivery Failures */}
      <div className="flex gap-2">
        <Button size="sm" variant={tab === 'calls' ? 'primary' : 'outline'} onClick={() => setTab('calls')}>
          <PhoneCall className="mr-1.5 h-3.5 w-3.5" />
          WebRTC Calls ({calls.length})
        </Button>
        <Button size="sm" variant={tab === 'failures' ? 'primary' : 'outline'} onClick={() => setTab('failures')}>
          <Flag className="mr-1.5 h-3.5 w-3.5" />
          Deleted & Missed Metadata
        </Button>
      </div>

      {tab === 'calls' ? (
        <div className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Recent WebRTC Calls (Metadata Only)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Open-source WebRTC + STUN/Coturn. Zero call audio/video recordings are stored.
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
                className="rounded border-[var(--border-default)]"
              />
              Flagged only
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Caller / Callee</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Duration</th>
                  <th className="px-4 py-2.5 font-medium">ICE Mode</th>
                  <th className="px-4 py-2.5 font-medium">Created</th>
                  <th className="px-4 py-2.5 text-right font-medium">Abuse Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {calls.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--bg-canvas)]">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                        {c.call_type === 'video' ? (
                          <Video className="h-3.5 w-3.5 text-[var(--purple-primary)]" />
                        ) : (
                          <PhoneCall className="h-3.5 w-3.5 text-[var(--purple-primary)]" />
                        )}
                        {c.call_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[var(--text-primary)]">
                      <div>{c.caller?.full_name || truncateId(c.caller_id, 8)}</div>
                      <div className="text-[var(--text-muted)]">→ {c.callee?.full_name || truncateId(c.callee_id, 8)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.reported_flag ? 'flagged' : c.status} />
                      {c.report_reason && (
                        <div className="mt-1 max-w-[160px] truncate text-[10px] text-[var(--text-muted)]">
                          {c.report_reason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-primary)]">{c.duration_seconds}s</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-muted)]">
                      {c.ice_server_mode ?? 'stun_only'}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{formatDateTime(c.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant={c.reported_flag ? 'outline' : 'danger'}
                        size="sm"
                        loading={flagMutation.isPending && flagMutation.variables?.id === c.id}
                        onClick={() => flagMutation.mutate({ id: c.id, nextFlag: !c.reported_flag })}
                      >
                        {c.reported_flag ? 'Clear flag' : 'Flag abuse'}
                      </Button>
                    </td>
                  </tr>
                ))}
                {!callsQuery.isLoading && calls.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-[var(--text-secondary)]">
                      No calls recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="surface-card overflow-hidden">
            <div className="border-b border-[var(--border-default)] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Deleted Messages (Metadata Only)</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {failuresQuery.data?.note ?? 'Message bodies are omitted for privacy.'}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2 font-medium">Type</th>
                    <th className="px-4 py-2 font-medium">Sender</th>
                    <th className="px-4 py-2 font-medium">Deleted At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {(failuresQuery.data?.deleted_messages ?? []).map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5"><Badge tone="neutral">{m.message_type}</Badge></td>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{truncateId(m.sender_id, 10)}</td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">{formatDateTime(m.deleted_at ?? undefined)}</td>
                    </tr>
                  ))}
                  {!failuresQuery.isLoading && (failuresQuery.data?.deleted_messages ?? []).length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                        No deleted messages recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="surface-card overflow-hidden">
            <div className="border-b border-[var(--border-default)] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Failed / Missed / Declined Calls</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2 font-medium">Type</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Reason</th>
                    <th className="px-4 py-2 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {(failuresQuery.data?.failed_or_missed_calls ?? []).map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 capitalize">{c.call_type}</td>
                      <td className="px-4 py-2.5"><StatusBadge status={c.status} /></td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">{c.end_reason || '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">{formatDateTime(c.created_at)}</td>
                    </tr>
                  ))}
                  {!failuresQuery.isLoading && (failuresQuery.data?.failed_or_missed_calls ?? []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                        No failed or missed calls recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Notifications & Campaigns (LIVE)
// ---------------------------------------------------------------------------
export function NotificationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [sendOpen, setSendOpen] = useState(false);
  const [target, setTarget] = useState<'user' | 'broadcast_active' | 'broadcast_verified' | 'broadcast_men' | 'broadcast_women'>('broadcast_active');
  const [userId, setUserId] = useState('');
  const [type, setType] = useState('promotional');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [deepLink, setDeepLink] = useState('purple://discover');
  const [typeFilter, setTypeFilter] = useState('');

  const listQuery = useQuery({
    queryKey: ['notifications', typeFilter],
    queryFn: ({ signal }) => adminApi.listNotifications({ type: typeFilter || undefined, limit: 40, offset: 0 }, signal),
  });
  const reportsQuery = useQuery({
    queryKey: ['notifications', 'delivery-reports'],
    queryFn: ({ signal }) => adminApi.getNotificationDeliveryReports(signal).then((r) => r.data),
  });
  const templatesQuery = useQuery({
    queryKey: ['notifications', 'templates'],
    queryFn: ({ signal }) => adminApi.listNotificationTemplates(signal).then((r) => r.data),
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      adminApi.sendNotification({
        target,
        user_id: target === 'user' ? userId.trim() : undefined,
        type,
        title: title.trim(),
        body: body.trim(),
        deep_link: deepLink.trim() || undefined,
      }),
    onSuccess: async (res) => {
      toast.success(
        `Sent to ${res.data.recipients_count} user${res.data.recipients_count === 1 ? '' : 's'}`,
        res.data.note,
      );
      setSendOpen(false);
      setTitle('');
      setBody('');
      setUserId('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
      ]);
    },
    onError: (err) => toast.error('Send failed', normalizeErrorMessage(err)),
  });

  const dr = reportsQuery.data;
  const rows = listQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Push Notifications & Campaigns"
        description="Send targeted in-app and FCM push notifications, inspect templates, and track delivery telemetry."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={listQuery.isFetching}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => {
                void listQuery.refetch();
                void reportsQuery.refetch();
              }}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Send className="h-3.5 w-3.5" />}
              onClick={() => setSendOpen(true)}
            >
              Send notification
            </Button>
          </div>
        }
      />

      {dr && !dr.fcm_configured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>FCM secret not yet configured.</strong> Notifications sent here are saved immediately as real
            in-app notifications in <code>public.notifications</code>. Add <code>FCM_SERVICE_ACCOUNT_JSON</code> as a
            Supabase Edge Function secret to enable external mobile push delivery.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Sent"
          value={formatNumber(dr?.total_notifications)}
          icon={Bell}
          tone="purple"
          loading={reportsQuery.isLoading}
        />
        <KpiCard
          label="Read Rate"
          value={dr ? `${dr.read_rate_pct}%` : '—'}
          sublabel={dr ? `${dr.read_count} read` : undefined}
          tone="success"
          loading={reportsQuery.isLoading}
        />
        <KpiCard
          label="Active FCM Devices"
          value={formatNumber(dr?.active_device_tokens.total)}
          sublabel={
            dr
              ? `Android ${dr.active_device_tokens.android} · iOS ${dr.active_device_tokens.ios}`
              : undefined
          }
          icon={Smartphone}
          loading={reportsQuery.isLoading}
        />
        <KpiCard
          label="FCM Provider"
          value={dr?.fcm_configured ? 'Connected' : 'In-App Only'}
          tone={dr?.fcm_configured ? 'success' : 'warning'}
        />
      </div>

      {/* Templates */}
      <div className="surface-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">Quick Templates</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(templatesQuery.data ?? []).map((tpl) => (
            <button
              key={tpl.key}
              type="button"
              onClick={() => {
                setType(tpl.type);
                setTitle(tpl.default_title);
                setBody(tpl.default_body);
                setDeepLink(tpl.deep_link ?? 'purple://discover');
                setSendOpen(true);
              }}
              className="cursor-pointer rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 text-left transition hover:border-[var(--purple-primary)]"
            >
              <p className="text-xs font-semibold text-[var(--text-primary)]">{tpl.name}</p>
              <p className="mt-1 line-clamp-2 text-[11px] text-[var(--text-secondary)]">{tpl.default_body}</p>
              <span className="mt-2 inline-block font-mono text-[10px] text-[var(--purple-primary)]">
                Use template →
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* History */}
      <div className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Delivery History</h2>
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-8 w-44 text-xs"
          >
            <option value="">All types</option>
            <option value="promotional">Promotional</option>
            <option value="new_match">New Match</option>
            <option value="new_like">New Like</option>
            <option value="verification_approved">Verification Approved</option>
            <option value="verification_rejected">Verification Rejected</option>
            <option value="report_status">Report / Safety</option>
            <option value="subscription_expiring">Subscription Expiring</option>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Recipient</th>
                <th className="px-4 py-2.5 font-medium">Title / Body</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Push Status</th>
                <th className="px-4 py-2.5 font-medium">Read</th>
                <th className="px-4 py-2.5 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {rows.map((n) => (
                <tr key={n.id} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3">
                    <Link
                      to={`/super-admin/users/${n.user_id}`}
                      className="font-medium text-[var(--purple-primary)] hover:underline"
                    >
                      {n.user?.full_name || truncateId(n.user_id, 10)}
                    </Link>
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <p className="font-semibold text-[var(--text-primary)]">{n.title}</p>
                    <p className="truncate text-[11px] text-[var(--text-secondary)]">{n.body}</p>
                  </td>
                  <td className="px-4 py-3"><Badge tone="neutral">{n.type}</Badge></td>
                  <td className="px-4 py-3"><Badge tone={n.push_status === 'sent' ? 'success' : 'info'}>{n.push_status}</Badge></td>
                  <td className="px-4 py-3">{n.is_read ? 'Read' : 'Unread'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-[var(--text-secondary)]">{formatDateTime(n.created_at)}</td>
                </tr>
              ))}
              {!listQuery.isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-[var(--text-secondary)]">
                    No notifications recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Send Modal */}
      <Modal
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        title="Send Notification"
        description="Creates real notification records in Supabase and queues FCM push delivery if configured."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setSendOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={sendMutation.isPending}
              disabled={!title.trim() || !body.trim() || (target === 'user' && !userId.trim())}
              leftIcon={<Send className="h-3.5 w-3.5" />}
              onClick={() => sendMutation.mutate()}
            >
              Send now
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Audience">
            <Select value={target} onChange={(e) => setTarget(e.target.value as typeof target)}>
              <option value="broadcast_active">All active users</option>
              <option value="broadcast_verified">Verified users only</option>
              <option value="broadcast_men">Boys / Men</option>
              <option value="broadcast_women">Girls / Women</option>
              <option value="user">Specific user UUID</option>
            </Select>
          </Field>
          {target === 'user' && (
            <Field label="Target User UUID" required>
              <Input
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                className="font-mono text-xs"
              />
            </Field>
          )}
          <Field label="Notification Type">
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="promotional">Promotional / Announcement</option>
              <option value="report_status">Safety Notice</option>
              <option value="subscription_expiring">Subscription Reminder</option>
              <option value="account_restricted">Account Notice</option>
            </Select>
          </Field>
          <Field label="Title" required>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short headline" />
          </Field>
          <Field label="Message Body" required>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write the notification message…" rows={3} />
          </Field>
          <Field label="Deep Link (optional)">
            <Input value={deepLink} onChange={(e) => setDeepLink(e.target.value)} className="font-mono text-xs" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. System Health & Failed Webhooks (LIVE)
// ---------------------------------------------------------------------------
export function SystemHealthPage() {
  const healthQuery = useQuery({
    queryKey: ['system-health'],
    refetchInterval: 30_000,
    queryFn: ({ signal }) => adminApi.getSystemHealth(signal).then((r) => r.data),
  });
  const webhooksQuery = useQuery({
    queryKey: ['webhooks', 'failed'],
    queryFn: ({ signal }) => adminApi.listFailedWebhooks({ limit: 25, offset: 0 }, signal).then((r) => r.data),
  });

  const h = healthQuery.data;
  const webhooks = webhooksQuery.data ?? [];

  const integrationItems = h
    ? [
        { label: 'Firebase Cloud Messaging (FCM)', ok: h.integrations.fcm_configured },
        { label: 'Coturn / WebRTC TURN Server', ok: h.integrations.turn_configured },
        { label: 'Razorpay Checkout API', ok: h.integrations.razorpay_configured },
        { label: 'Razorpay Webhook Secret', ok: h.integrations.razorpay_webhook_configured },
        { label: 'Apple StoreKit IAP', ok: h.integrations.apple_iap_configured },
        { label: 'Google Play Billing', ok: h.integrations.google_play_configured },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Health"
        description="Live database latency, background job queue, webhook errors, storage utilization, and server integration readiness."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={healthQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => {
              void healthQuery.refetch();
              void webhooksQuery.refetch();
            }}
          >
            Run health check
          </Button>
        }
      />

      {h?.integrations.temp_test_otp_enabled && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>TEMP_TEST_OTP_CODE is currently enabled on Supabase.</strong> Remove this secret before public
            production launch.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Overall Status"
          value={h ? h.status.toUpperCase() : '—'}
          sublabel={h ? `Checked ${formatDateTime(h.checked_at)}` : env.appEnv}
          icon={Activity}
          tone={h?.status === 'healthy' ? 'success' : 'warning'}
          loading={healthQuery.isLoading}
        />
        <KpiCard
          label="Database Latency"
          value={h ? `${h.database.latency_ms} ms` : '—'}
          sublabel={h ? `${h.database.users_count} users · ${h.database.messages_count} msgs` : undefined}
          icon={Database}
          tone={h && h.database.latency_ms < 500 ? 'success' : 'warning'}
          loading={healthQuery.isLoading}
        />
        <KpiCard
          label="Failed Webhooks"
          value={formatNumber(h?.webhooks.failed_count)}
          sublabel={h ? `${h.calls.stale_ringing_count} stale ringing calls` : undefined}
          tone={(h?.webhooks.failed_count ?? 0) > 0 ? 'danger' : 'success'}
          loading={healthQuery.isLoading}
        />
        <KpiCard
          label="Storage Usage"
          value={h?.storage ? formatBytes(Number(h.storage.total_bytes ?? 0)) : '—'}
          sublabel={h?.storage ? `${h.storage.utilization_pct}% of quota` : undefined}
          icon={HardDrive}
          tone="purple"
          loading={healthQuery.isLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
            Integration Readiness (Booleans Only)
          </h2>
          <p className="mb-4 text-xs text-[var(--text-secondary)]">
            Secret values are never exposed. Indicators reflect server-side Edge Function environment checks.
          </p>
          <div className="space-y-2.5">
            {integrationItems.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium text-[var(--text-primary)]">{item.label}</span>
                <span className={`inline-flex items-center gap-1 font-semibold ${item.ok ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {item.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                  {item.ok ? 'Configured' : 'Not set'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Background Jobs Queue</h2>
            <Link to="/super-admin/storage" className="text-xs font-semibold text-[var(--purple-primary)] hover:underline">
              Storage Monitor →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] text-[var(--text-muted)]">Pending</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-[var(--text-primary)]">{h?.jobs.pending ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] text-[var(--text-muted)]">Completed</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-emerald-600">{h?.jobs.completed ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] text-[var(--text-muted)]">Failed</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-amber-600">{h?.jobs.failed ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] text-[var(--text-muted)]">Dead Letter</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-red-600">{h?.jobs.dead_letter ?? 0}</p>
            </div>
          </div>
          <div className="mt-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] text-[var(--text-muted)]">
            <div className="truncate">API: {env.apiBaseUrl}</div>
            <div className="truncate">Auth: {env.supabaseUrl}</div>
          </div>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b border-[var(--border-default)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Failed / Unprocessed Payment Webhooks</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Provider</th>
                <th className="px-4 py-2.5 font-medium">Event Type</th>
                <th className="px-4 py-2.5 font-medium">Signature</th>
                <th className="px-4 py-2.5 font-medium">Error</th>
                <th className="px-4 py-2.5 font-medium">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {webhooks.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3 font-semibold uppercase">{w.provider}</td>
                  <td className="px-4 py-3 font-mono text-[11px]">{w.event_type}</td>
                  <td className="px-4 py-3">
                    <Badge tone={w.signature_verified ? 'success' : 'danger'}>
                      {w.signature_verified ? 'Verified' : 'Invalid'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-red-600">{w.error_message || 'Pending'}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{formatDateTime(w.created_at)}</td>
                </tr>
              ))}
              {!webhooksQuery.isLoading && webhooks.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[var(--text-secondary)]">
                    No failed payment webhooks. All incoming webhook events are clean.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. Security Center (LIVE)
// ---------------------------------------------------------------------------
export function SecurityPage() {
  const secQuery = useQuery({
    queryKey: ['security', 'summary'],
    refetchInterval: 30_000,
    queryFn: ({ signal }) => adminApi.getSecuritySummary(signal).then((r) => r.data),
  });

  const sec = secQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Center"
        description="Live authentication failure metrics, OTP rate limits, RBAC controls, and privileged audit activity."
        actions={
          <Link to="/super-admin/audit-logs">
            <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Full audit logs
            </Button>
          </Link>
        }
      />

      {sec?.temp_test_otp_enabled && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Action required before launch:</strong> <code>TEMP_TEST_OTP_CODE</code> is active on the server.
            Disable it once QA testing finishes.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Failed Auth (24h / 7d)"
          value={sec ? `${sec.failed_auth_24h} / ${sec.failed_auth_7d}` : '—'}
          icon={ShieldAlert}
          tone={(sec?.failed_auth_24h ?? 0) > 10 ? 'danger' : 'default'}
          loading={secQuery.isLoading}
        />
        <KpiCard
          label="OTP Rate Blocks"
          value={formatNumber(sec?.active_otp_rate_blocks)}
          sublabel="Currently blocked identifiers"
          tone={(sec?.active_otp_rate_blocks ?? 0) > 0 ? 'warning' : 'success'}
          loading={secQuery.isLoading}
        />
        <KpiCard
          label="Banned / Suspended"
          value={sec ? `${sec.banned_users} / ${sec.suspended_users}` : '—'}
          sublabel={sec ? `${sec.restricted_users} restricted · ${sec.flagged_calls} flagged calls` : undefined}
          tone="danger"
          loading={secQuery.isLoading}
        />
        <KpiCard
          label="Active Admin Staff"
          value={formatNumber(sec?.active_admin_staff)}
          icon={Shield}
          tone="purple"
          loading={secQuery.isLoading}
        />
      </div>

      <div className="surface-card p-5">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[var(--purple-primary)]" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Active Security Controls</h2>
        </div>
        <ul className="mt-3 grid grid-cols-1 gap-2.5 text-xs text-[var(--text-secondary)] sm:grid-cols-2">
          <li className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            Server-side RBAC verified on every Edge Function call
          </li>
          <li className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            Immutable append-only <code>admin_audit_logs</code> &amp; 53/53 RLS tables
          </li>
          <li className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            180s signed URLs for verification photos, 300s for report evidence
          </li>
          <li className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            Zero service-role or private provider keys in frontend bundle
          </li>
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card overflow-hidden">
          <div className="border-b border-[var(--border-default)] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Auth Failures</h2>
          </div>
          <ul className="divide-y divide-[var(--border-default)]">
            {(sec?.recent_auth_failures ?? []).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 px-5 py-3 text-xs">
                <div>
                  <span className="font-mono font-medium text-[var(--text-primary)]">{item.event_type}</span>
                  {item.failure_reason && (
                    <p className="text-[11px] text-[var(--text-muted)]">{item.failure_reason}</p>
                  )}
                </div>
                <span className="whitespace-nowrap text-[var(--text-muted)]">{formatDateTime(item.created_at)}</span>
              </li>
            ))}
            {!secQuery.isLoading && (sec?.recent_auth_failures ?? []).length === 0 && (
              <li className="px-5 py-8 text-center text-xs text-[var(--text-secondary)]">
                No recent authentication failures.
              </li>
            )}
          </ul>
        </div>

        <div className="surface-card overflow-hidden">
          <div className="border-b border-[var(--border-default)] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Latest Privileged Admin Events</h2>
          </div>
          <ul className="divide-y divide-[var(--border-default)]">
            {(sec?.recent_admin_events ?? []).map((item) => (
              <li key={item.id} className="flex items-center justify-between px-5 py-3 text-xs">
                <div>
                  <span className="font-mono text-[var(--text-primary)]">{item.action}</span>
                  <span className="ml-2 text-[var(--text-muted)]">{item.resource_type ?? 'system'}</span>
                </div>
                <span className="whitespace-nowrap text-[var(--text-muted)]">{formatDateTime(item.created_at)}</span>
              </li>
            ))}
            {!secQuery.isLoading && (sec?.recent_admin_events ?? []).length === 0 && (
              <li className="px-5 py-8 text-center text-xs text-[var(--text-secondary)]">
                No recent admin audit events.
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
