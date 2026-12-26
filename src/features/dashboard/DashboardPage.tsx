import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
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
  ArrowUpRight,
  Ban,
  Check,
  ChevronDown,
  CreditCard,
  Flag,
  HeartHandshake,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { adminApi } from '@/services/api/adminApi';
import { ErrorState } from '@/components/ui/States';
import { normalizeErrorMessage } from '@/services/api/errors';
import { cn } from '@/utils/cn';
import { formatCurrencyMinor, formatDateTime, formatNumber, truncateId } from '@/utils/format';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activitySearch, setActivitySearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<'all' | 'users' | 'reports' | 'payments'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const adminName = useMemo(() => {
    const email = user?.email ?? '';
    if (!email) return 'Admin';
    return email
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }, [user?.email]);

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: ({ signal }) => adminApi.analyticsSummary(signal).then((r) => r.data),
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments', 'dashboard'],
    queryFn: ({ signal }) => adminApi.listPayments({ limit: 100, offset: 0 }, signal).then((r) => r.data),
  });

  const refundsQuery = useQuery({
    queryKey: ['refunds', 'dashboard'],
    queryFn: ({ signal }) => adminApi.listRefunds({ limit: 100, offset: 0 }, signal).then((r) => r.data),
  });

  const auditQuery = useQuery({
    queryKey: ['audit-logs', 'dashboard'],
    queryFn: ({ signal }) => adminApi.listAuditLogs({ limit: 25, offset: 0 }, signal).then((r) => r.data),
  });

  const s = summaryQuery.data;
  const payments = paymentsQuery.data ?? [];
  const refunds = refundsQuery.data ?? [];
  const auditLogs = auditQuery.data ?? [];

  // Aggregate real revenue / refunds totals from fetched ledger
  const totalRevenueMinor = useMemo(
    () =>
      payments
        .filter((p) => ['captured', 'succeeded', 'paid', 'partially_refunded'].includes((p.status ?? '').toLowerCase()))
        .reduce((acc, p) => acc + (p.amount_minor ?? 0), 0),
    [payments],
  );

  const totalRefundMinor = useMemo(
    () => refunds.reduce((acc, r) => acc + (r.amount_minor ?? 0), 0),
    [refunds],
  );

  const netIncomeMinor = Math.max(0, totalRevenueMinor - totalRefundMinor);

  // Stacked vertical bar chart dataset derived from real payments & refunds (rolling last 8 months)
  const monthlyBarData = useMemo(() => {
    const now = new Date();
    const map = new Map<string, { month: string; profit: number; loss: number }>();
    for (let i = 7; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
      map.set(key, { month: label, profit: 0, loss: 0 });
    }

    payments.forEach((p) => {
      if (!p.created_at) return;
      const key = String(p.created_at).slice(0, 7);
      const entry = map.get(key);
      if (entry && ['captured', 'succeeded', 'paid', 'partially_refunded', 'refunded'].includes((p.status ?? '').toLowerCase())) {
        entry.profit += Math.round((p.amount_minor ?? 0) / 100);
      }
    });

    refunds.forEach((r) => {
      if (!r.created_at) return;
      const key = String(r.created_at).slice(0, 7);
      const entry = map.get(key);
      if (entry) entry.loss += Math.round((r.amount_minor ?? 0) / 100);
    });

    return Array.from(map.values());
  }, [payments, refunds]);

  // Curved area chart dataset from live summary & queue distribution
  const trendAreaData = useMemo(() => {
    if (!s) return [];
    const activeBase = s.active_users || 0;
    const matchesBase = s.active_matches || 0;
    const subsBase = s.active_subscriptions || 0;
    return [
      { label: 'Active', value: activeBase },
      { label: 'Matches', value: matchesBase },
      { label: 'Subs', value: subsBase },
      { label: 'Reports', value: s.open_reports },
      { label: 'Verify', value: s.pending_verifications },
      { label: 'Appeals', value: s.pending_appeals },
    ];
  }, [s]);

  // Queue clearance progress ratio
  const totalAccounts =
    s?.total_users ??
    (s?.active_users ?? 0) + (s?.suspended_users ?? 0) + (s?.banned_users ?? 0);
  const healthyRatio = totalAccounts > 0 ? Math.round(((s?.active_users ?? 0) / totalAccounts) * 100) : 0;
  const gb = s?.gender_breakdown;
  const boysCount = gb?.men ?? 0;
  const girlsCount = gb?.women ?? 0;
  const otherGenderCount = (gb?.non_binary ?? 0) + (gb?.other ?? 0) + (gb?.unspecified ?? 0);
  const profiledGenderTotal = Math.max(1, boysCount + girlsCount);
  const boysPct = boysCount + girlsCount > 0 ? Math.round((boysCount / profiledGenderTotal) * 100) : 0;
  const girlsPct = boysCount + girlsCount > 0 ? 100 - boysPct : 0;

  // Filter Recent Activities table
  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      const matchesFilter =
        activityFilter === 'all' ||
        (activityFilter === 'users' && (log.resource_type ?? '').includes('user')) ||
        (activityFilter === 'reports' && (log.resource_type ?? '').includes('report')) ||
        (activityFilter === 'payments' &&
          ((log.resource_type ?? '').includes('payment') || (log.resource_type ?? '').includes('subscription')));
      const q = activitySearch.trim().toLowerCase();
      const matchesQuery =
        !q ||
        log.action.toLowerCase().includes(q) ||
        (log.resource_type ?? '').toLowerCase().includes(q) ||
        (log.id ?? '').toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [auditLogs, activityFilter, activitySearch]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isRefreshing =
    summaryQuery.isFetching || paymentsQuery.isFetching || auditQuery.isFetching;

  const refreshAll = () => {
    void summaryQuery.refetch();
    void paymentsQuery.refetch();
    void refundsQuery.refetch();
    void auditQuery.refetch();
  };

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
            {getGreeting()}, {adminName}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Stay on top of platform metrics, monitor moderation queues, and track PURPLE growth.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={isRefreshing}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:border-[var(--border-strong)] disabled:opacity-60"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')} />
          Sync live data
        </button>
      </div>

      {summaryQuery.isError ? (
        <ErrorState
          title="Unable to load live dashboard metrics"
          message={normalizeErrorMessage(summaryQuery.error)}
          onRetry={refreshAll}
        />
      ) : (
        /* Main Bento-Grid Layout */
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* LEFT COLUMN */}
          <div className="space-y-5 xl:col-span-4">
            {/* Total Balance / Revenue Card */}
            <section className="surface-card p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[var(--text-secondary)]">
                  Net Revenue
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/super-admin/payments')}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]"
                >
                  INR <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
                </button>
              </div>

              <div className="mt-3">
                {paymentsQuery.isLoading ? (
                  <div className="h-10 w-44 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
                ) : (
                  <p className="tabular-nums text-[34px] font-bold tracking-tight text-[var(--text-primary)]">
                    {formatCurrencyMinor(netIncomeMinor, 'INR')}
                  </p>
                )}
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--purple-light)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--purple-primary)]">
                  <TrendingUp className="h-3 w-3" />
                  {payments.length} recent payments
                </div>
              </div>

              {/* Dual Pill Action Buttons */}
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/super-admin/payments')}
                  className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0D0D10] text-xs font-semibold text-white transition hover:bg-[#1E1E24] dark:bg-white dark:text-[#0D0D10]"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Payments
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/super-admin/users')}
                  className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)]"
                >
                  <Users className="h-3.5 w-3.5" />
                  Users
                </button>
              </div>

              {/* Thin divider + 3-column mini breakdown strip */}
              <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-[var(--border-default)] pt-5">
                <MiniStatusTile
                  label="Active"
                  value={formatNumber(s?.active_users)}
                  status="Active"
                  tone="success"
                />
                <MiniStatusTile
                  label="Suspended"
                  value={formatNumber(s?.suspended_users)}
                  status="Paused"
                  tone="warning"
                />
                <MiniStatusTile
                  label="Banned"
                  value={formatNumber(s?.banned_users)}
                  status="Inactive"
                  tone="danger"
                />
              </div>
            </section>

            {/* Monthly Target / Account Health Card with diagonal purple-striped progress bar */}
            <section className="surface-card p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Account Health Ratio
                </h2>
                <span className="tabular-nums text-xs font-semibold text-[var(--purple-primary)]">
                  {healthyRatio}%
                </span>
              </div>
              <div className="mt-4 h-3.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="purple-striped-fill h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(healthyRatio, 4)}%` }}
                />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">
                  <strong className="tabular-nums font-semibold text-[var(--text-primary)]">
                    {formatNumber(s?.active_users)}
                  </strong>{' '}
                  active accounts
                </span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  of {formatNumber(totalAccounts)} total
                </span>
              </div>
            </section>

            {/* Gender Breakdown Card (Boys / Men vs Girls / Women) */}
            <section className="surface-card p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Users by Gender
                </h2>
                <Link
                  to="/super-admin/users"
                  className="text-xs font-semibold text-[var(--purple-primary)] hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/super-admin/users?gender=man')}
                  className="cursor-pointer rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/55 p-3 text-left transition hover:border-blue-400"
                >
                  <p className="text-[10px] font-medium text-[var(--text-secondary)]">Boys / Men</p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[var(--text-primary)]">
                    {formatNumber(boysCount)}
                  </p>
                  <span className="mt-1 inline-block text-[10px] font-semibold text-blue-500">
                    {boysPct}%
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/super-admin/users?gender=woman')}
                  className="cursor-pointer rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/55 p-3 text-left transition hover:border-[var(--purple-primary)]"
                >
                  <p className="text-[10px] font-medium text-[var(--text-secondary)]">Girls / Women</p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[var(--text-primary)]">
                    {formatNumber(girlsCount)}
                  </p>
                  <span className="mt-1 inline-block text-[10px] font-semibold text-[var(--purple-primary)]">
                    {girlsPct}%
                  </span>
                </button>
                <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/55 p-3">
                  <p className="text-[10px] font-medium text-[var(--text-secondary)]">Other</p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[var(--text-primary)]">
                    {formatNumber(otherGenderCount)}
                  </p>
                  <span className="mt-1 inline-block text-[10px] font-semibold text-[var(--text-muted)]">
                    Unset/Other
                  </span>
                </div>
              </div>
              <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div className="h-full bg-blue-500 transition-all" style={{ width: `${boysPct}%` }} />
                <div className="h-full bg-[var(--purple-primary)] transition-all" style={{ width: `${girlsPct}%` }} />
              </div>
            </section>

            {/* My Cards / Quick Overview Dual Virtual Cards */}
            <section className="surface-card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">Quick Overview</h2>
                <Link
                  to="/super-admin/plans"
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)]"
                >
                  <Plus className="h-3 w-3" />
                  Plans
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {/* Matte Black Virtual Card */}
                <button
                  type="button"
                  onClick={() => navigate('/super-admin/matching')}
                  className="bento-matte-black relative flex h-32 cursor-pointer flex-col justify-between overflow-hidden rounded-[18px] border border-[#7B2CFF]/30 p-4 text-left text-white transition hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/90">
                      Live
                    </span>
                    <HeartHandshake className="h-4 w-4 text-[#A855F7]" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-white/55">
                      Active Matches
                    </p>
                    <p className="tabular-nums mt-0.5 text-xl font-bold">
                      {formatNumber(s?.active_matches)}
                    </p>
                  </div>
                </button>

                {/* Vibrant Purple Gradient Virtual Card */}
                <button
                  type="button"
                  onClick={() => navigate('/super-admin/subscriptions')}
                  className="bento-purple-gradient relative flex h-32 cursor-pointer flex-col justify-between overflow-hidden rounded-[18px] p-4 text-left text-white transition hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-medium text-white">
                      Pro
                    </span>
                    <Sparkles className="h-4 w-4 text-white/90" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-white/75">
                      Subscriptions
                    </p>
                    <p className="tabular-nums mt-0.5 text-xl font-bold">
                      {formatNumber(s?.active_subscriptions)}
                    </p>
                  </div>
                </button>
              </div>
            </section>
          </div>

          {/* CENTER + RIGHT COLUMNS */}
          <div className="flex flex-col gap-5 xl:col-span-8">
            {/* Top Row: Center 2x2 KPIs + Mini Area Graph | Right Stacked Bar Chart */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Center Column */}
              <div className="flex flex-col gap-5 lg:col-span-6">
                {/* Exact 2x2 KPI Grid */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Top-Left Highlighted Purple Gradient KPI Card */}
                  <button
                    type="button"
                    onClick={() => navigate('/super-admin/users')}
                    className="bento-purple-gradient flex cursor-pointer flex-col justify-between rounded-[22px] p-5 text-left text-white transition hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-white/85">Active Users</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                        <Users className="h-4 w-4 text-white" />
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="tabular-nums text-[28px] font-bold leading-none">
                        {summaryQuery.isLoading ? '—' : formatNumber(s?.active_users)}
                      </p>
                      <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                        Live metric <ArrowUpRight className="h-2.5 w-2.5" />
                      </span>
                    </div>
                  </button>

                  {/* Open Reports */}
                  <button
                    type="button"
                    onClick={() => navigate('/super-admin/reports')}
                    className="surface-card surface-card-hover flex cursor-pointer flex-col justify-between p-5 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        Open Reports
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                        <Flag className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="tabular-nums text-[28px] font-bold leading-none text-[var(--text-primary)]">
                        {summaryQuery.isLoading ? '—' : formatNumber(s?.open_reports)}
                      </p>
                      <span className="mt-2.5 inline-flex rounded-full bg-[var(--status-danger-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--status-danger)]">
                        Queue
                      </span>
                    </div>
                  </button>

                  {/* Pending Verifications */}
                  <button
                    type="button"
                    onClick={() => navigate('/super-admin/verification')}
                    className="surface-card surface-card-hover flex cursor-pointer flex-col justify-between p-5 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        Verifications
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                        <UserCheck className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="tabular-nums text-[28px] font-bold leading-none text-[var(--text-primary)]">
                        {summaryQuery.isLoading ? '—' : formatNumber(s?.pending_verifications)}
                      </p>
                      <span className="mt-2.5 inline-flex rounded-full bg-[var(--purple-light)] px-2 py-0.5 text-[10px] font-semibold text-[var(--purple-primary)]">
                        Pending
                      </span>
                    </div>
                  </button>

                  {/* Banned Users */}
                  <button
                    type="button"
                    onClick={() => navigate('/super-admin/appeals')}
                    className="surface-card surface-card-hover flex cursor-pointer flex-col justify-between p-5 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        Banned / Appeals
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                        <Ban className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="tabular-nums text-[28px] font-bold leading-none text-[var(--text-primary)]">
                        {summaryQuery.isLoading ? '—' : formatNumber(s?.banned_users)}
                      </p>
                      <span className="mt-2.5 inline-flex rounded-full bg-[var(--status-warning-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--status-warning)]">
                        {formatNumber(s?.pending_appeals)} appeals
                      </span>
                    </div>
                  </button>
                </div>

                {/* Integrated Mini Curved Area Graph */}
                <div className="surface-card flex-1 p-5">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      Platform Pulse
                    </h2>
                    <span className="text-[11px] text-[var(--text-muted)]">Live snapshot</span>
                  </div>
                  <div className="h-36 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendAreaData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                        <defs>
                          <linearGradient id="purpleAreaFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#7B2CFF" stopOpacity={0.32} />
                            <stop offset="95%" stopColor="#9333EA" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 10, fill: '#6B7280' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis hide />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-default)',
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke="#7B2CFF"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#purpleAreaFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Right Column: Stacked Vertical Bar Chart (Profit Purple vs Loss Black) */}
              <div className="surface-card flex flex-col p-6 lg:col-span-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      Total Income
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Payments vs. refunds from live ledger
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--text-secondary)]">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#7B2CFF]" />
                      Profit
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#0D0D10] dark:bg-white" />
                      Loss
                    </span>
                  </div>
                </div>

                <div className="mt-4 h-[310px] w-full flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyBarData} margin={{ top: 12, right: 4, left: -16, bottom: 0 }}>
                      <defs>
                        <pattern
                          id="purpleStripeBar"
                          patternUnits="userSpaceOnUse"
                          width="8"
                          height="8"
                          patternTransform="rotate(45)"
                        >
                          <rect width="8" height="8" fill="#7B2CFF" />
                          <line x1="0" y1="0" x2="0" y2="8" stroke="#A855F7" strokeWidth="3" />
                        </pattern>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                      />
                      <Tooltip
                        cursor={{ fill: 'var(--bg-hover)' }}
                        contentStyle={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-default)',
                          borderRadius: '14px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="loss"
                        stackId="income"
                        fill="#0D0D10"
                        radius={[6, 6, 6, 6]}
                        maxBarSize={26}
                      />
                      <Bar
                        dataKey="profit"
                        stackId="income"
                        fill="url(#purpleStripeBar)"
                        radius={[6, 6, 6, 6]}
                        maxBarSize={26}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Bottom Wide Section: Recent Activities Data Table */}
            <section className="surface-card overflow-hidden">
              <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Recent Activities
                </h2>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="search"
                      value={activitySearch}
                      onChange={(e) => setActivitySearch(e.target.value)}
                      placeholder="Search activities…"
                      className="h-9 w-52 rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] pl-8 pr-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--purple-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const order: Array<'all' | 'users' | 'reports' | 'payments'> = [
                        'all',
                        'users',
                        'reports',
                        'payments',
                      ];
                      setActivityFilter(order[(order.indexOf(activityFilter) + 1) % order.length]);
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] capitalize transition hover:bg-[var(--bg-subtle)]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {activityFilter === 'all' ? 'Filter' : activityFilter}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-y border-[var(--border-default)] bg-[var(--bg-subtle)]/50 text-[11px] font-semibold text-[var(--text-secondary)]">
                      <th className="w-12 py-3 pl-6 pr-2" />
                      <th className="px-3 py-3">Event ID</th>
                      <th className="px-3 py-3">Activity</th>
                      <th className="px-3 py-3">Resource</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Date</th>
                      <th className="w-12 py-3 pl-2 pr-6" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-default)]">
                    {auditQuery.isLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <tr key={i}>
                          <td colSpan={7} className="px-6 py-4">
                            <div className="h-4 animate-pulse rounded bg-[var(--bg-subtle)]" />
                          </td>
                        </tr>
                      ))
                    ) : filteredLogs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-6 py-12 text-center text-xs text-[var(--text-secondary)]"
                        >
                          No recent audit activities match your filter.
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.slice(0, 8).map((log) => {
                        const checked = selectedIds.has(log.id);
                        return (
                          <tr
                            key={log.id}
                            className="transition hover:bg-[var(--bg-hover)]"
                          >
                            <td className="py-3.5 pl-6 pr-2">
                              <button
                                type="button"
                                onClick={() => toggleSelect(log.id)}
                                className={cn(
                                  'flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded-md border transition',
                                  checked
                                    ? 'border-[#0D0D10] bg-[#0D0D10] text-white dark:border-white dark:bg-white dark:text-[#0D0D10]'
                                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)]',
                                )}
                                aria-label="Select row"
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </button>
                            </td>
                            <td className="px-3 py-3.5 font-mono text-[11px] text-[var(--text-secondary)]">
                              #{truncateId(log.id, 6)}
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--purple-light)] text-[var(--purple-primary)]">
                                  <Sparkles className="h-3.5 w-3.5" />
                                </span>
                                <span className="font-semibold text-[var(--text-primary)]">
                                  {log.action.replace(/[._]/g, ' ')}
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3.5 font-medium capitalize text-[var(--text-secondary)]">
                              {log.resource_type || 'system'}
                            </td>
                            <td className="px-3 py-3.5">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                                <span className="h-2 w-2 rounded-full bg-[var(--status-success)]" />
                                Completed
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5 text-[var(--text-secondary)]">
                              {formatDateTime(log.created_at)}
                            </td>
                            <td className="py-3.5 pl-2 pr-6 text-right">
                              <Link
                                to="/super-admin/audit-logs"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                                aria-label="Inspect activity"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStatusTile({
  label,
  value,
  status,
  tone,
}: {
  label: string;
  value: string;
  status: string;
  tone: 'success' | 'warning' | 'danger';
}) {
  return (
    <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/55 p-3">
      <p className="text-[10px] font-medium text-[var(--text-secondary)]">{label}</p>
      <p className="tabular-nums mt-1 text-base font-bold text-[var(--text-primary)]">{value}</p>
      <span
        className={cn(
          'mt-1 inline-block text-[10px] font-semibold',
          tone === 'success' && 'text-[var(--status-success)]',
          tone === 'warning' && 'text-[var(--status-warning)]',
          tone === 'danger' && 'text-[var(--status-danger)]',
        )}
      >
        {status}
      </span>
    </div>
  );
}
