import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Clock,
  Eye,
  EyeOff,
  MapPin,
  RefreshCw,
  ScrollText,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/app/providers/AuthProvider';
import { useTheme } from '@/app/providers/ThemeProvider';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { isSuperAdmin } from '@/constants/permissions';
import { adminApi } from '@/services/api/adminApi';
import type { AdminMapConfig } from '@/types/api';
import { MapDistributionView } from './MapDistributionView';
import { RegionalDistributionCard } from './RegionalDistributionCard';

type TabKey = 'map' | 'overview' | 'users' | 'moderation' | 'analytics' | 'config' | 'audit';

const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

function formatRelative(ts?: string | null): string {
  if (!ts) return 'Never';
  const diffMin = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  return `${Math.floor(diffH / 24)}d ago`;
}

export function MapManagementPage() {
  const { admin } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const canEditConfig = isSuperAdmin(admin?.role_code);
  const qc = useQueryClient();

  // Default directly to the interactive Map tab so Customer ID search is immediately visible
  const [tab, setTab] = useState<TabKey>('map');
  const [search, setSearch] = useState('');
  const [visFilter, setVisFilter] = useState('all');
  const [availFilter, setAvailFilter] = useState('all');
  const [configDraft, setConfigDraft] = useState<Partial<AdminMapConfig>>({});
  const [toast, setToast] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['admin-map-overview'],
    queryFn: ({ signal }) => adminApi.getMapOverview(signal),
  });
  const usersQuery = useQuery({
    queryKey: ['admin-map-users', search, visFilter, availFilter],
    queryFn: ({ signal }) =>
      adminApi.listMapUsers(
        { search: search || undefined, visibility: visFilter, availability: availFilter, limit: 50, offset: 0 },
        signal,
      ),
    enabled: tab === 'users',
  });
  const moderationQuery = useQuery({
    queryKey: ['admin-map-moderation'],
    queryFn: ({ signal }) => adminApi.listMapModeration(signal),
    enabled: tab === 'moderation',
  });
  const auditQuery = useQuery({
    queryKey: ['admin-map-audit'],
    queryFn: ({ signal }) => adminApi.listMapAuditLogs(signal),
    enabled: tab === 'audit',
  });

  const saveConfigMutation = useMutation({
    mutationFn: (payload: Partial<AdminMapConfig>) => adminApi.updateMapConfig(payload),
    onSuccess: () => {
      setToast('Map configuration saved & audited.');
      qc.invalidateQueries({ queryKey: ['admin-map-overview'] });
      qc.invalidateQueries({ queryKey: ['admin-map-audit'] });
      setTimeout(() => setToast(null), 3500);
    },
    onError: (err: Error) => {
      setToast(`Failed to save config: ${err.message}`);
      setTimeout(() => setToast(null), 4000);
    },
  });

  const ov = overviewQuery.data?.data.overview;
  const serverConfig = overviewQuery.data?.data.config;
  const activeStyleUrl = String(serverConfig?.map_style_url ?? DEFAULT_STYLE_URL);

  useEffect(() => {
    if (serverConfig) setConfigDraft(serverConfig);
  }, [serverConfig]);

  const kpis = useMemo(
    () => [
      { label: 'Total Users', value: ov?.total_registered_users ?? 0, icon: Users, color: 'var(--text-secondary)' },
      { label: 'With Location', value: ov?.users_with_location ?? 0, icon: MapPin, color: 'var(--purple-primary)' },
      { label: 'Map Opt-In', value: `${ov?.map_visibility_enabled ?? 0} (${ov?.opt_in_pct ?? 0}%)`, icon: Eye, color: 'var(--status-success)' },
      { label: 'Eligible On Map', value: ov?.eligible_map_users ?? 0, icon: ShieldCheck, color: 'var(--purple-secondary)' },
      { label: 'Stale Locations', value: ov?.stale_location_users ?? 0, icon: Clock, color: 'var(--status-warning)' },
      { label: 'Reported Users', value: ov?.reported_users ?? 0, icon: ShieldAlert, color: '#F97316' },
      { label: 'Suspended / Banned', value: ov?.suspended_or_banned_users ?? 0, icon: EyeOff, color: 'var(--status-danger)' },
    ],
    [ov],
  );

  const tabs: Array<{ id: TabKey; label: string; icon: typeof MapPin }> = [
    { id: 'map', label: 'Map', icon: Activity },
    { id: 'overview', label: 'Overview', icon: MapPin },
    { id: 'users', label: 'User Locations', icon: Users },
    { id: 'moderation', label: 'Moderation', icon: ShieldAlert },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'config', label: 'Settings', icon: Settings2 },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText },
  ];

  const inputClass =
    'rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--purple-primary)] focus:outline-none';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Map Management
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            MapLibre GL JS + OpenFreeMap Liberty. Privacy-safe grid quantization prevents triangulation; exact GPS is never exposed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void overviewQuery.refetch();
            void qc.invalidateQueries({ queryKey: ['admin-map-distribution'] });
            if (tab === 'users') void usersQuery.refetch();
            if (tab === 'moderation') void moderationQuery.refetch();
            if (tab === 'audit') void auditQuery.refetch();
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:bg-[var(--bg-hover)]"
        >
          <RefreshCw className={`h-4 w-4 ${overviewQuery.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {toast && (
        <div
          className="rounded-xl border border-[var(--border-default)] px-4 py-2.5 text-sm font-medium text-[var(--purple-primary)]"
          style={{ backgroundColor: 'var(--purple-light)' }}
        >
          {toast}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-default)] pb-2.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition"
              style={
                active
                  ? {
                      background: 'var(--purple-gradient)',
                      color: '#FFFFFF',
                      boxShadow: 'var(--shadow-purple)',
                    }
                  : {
                      color: 'var(--text-secondary)',
                      backgroundColor: 'transparent',
                    }
              }
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'map' && (
        <MapDistributionView styleUrl={activeStyleUrl} />
      )}

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4 xl:grid-cols-7">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="surface-card p-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-secondary)]">
                    <span className="truncate">{k.label}</span>
                    <Icon className="h-4 w-4 shrink-0" style={{ color: k.color }} />
                  </div>
                  <div className="tabular-nums mt-2 text-xl font-bold text-[var(--text-primary)]">
                    {overviewQuery.isLoading ? (
                      <div className="h-6 w-12 animate-pulse rounded bg-[var(--bg-subtle)]" />
                    ) : (
                      k.value
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <RegionalDistributionCard
            title="Regional Distribution"
            subtitle="Total locations and active opted-in members ranked by city"
            rows={ov?.regional_distribution ?? []}
            loading={overviewQuery.isLoading}
            error={overviewQuery.isError}
            onRetry={() => void overviewQuery.refetch()}
          />
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, city or exact user ID…"
                className={`${inputClass} w-full pl-9`}
              />
            </div>
            <select value={visFilter} onChange={(e) => setVisFilter(e.target.value)} className={inputClass}>
              <option value="all">All Visibility</option>
              <option value="visible">Opted In</option>
              <option value="hidden">Hidden</option>
            </select>
            <select value={availFilter} onChange={(e) => setAvailFilter(e.target.value)} className={inputClass}>
              <option value="all">All Availability</option>
              <option value="available">Fresh GPS</option>
              <option value="stale">Stale GPS</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
          <div className="surface-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-default)] text-xs uppercase text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Map Visibility</th>
                  <th className="px-4 py-3">Location State</th>
                  <th className="px-4 py-3">Last Update</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {(usersQuery.data?.data ?? []).map((u) => (
                  <tr key={u.user_id} className="transition hover:bg-[var(--bg-hover)]">
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                      <div className="flex items-center gap-1">
                        <span>{u.full_name}</span>
                        <span className="ml-1 font-mono text-[11px] font-normal text-[var(--text-muted)]">
                          {u.user_id.slice(0, 8)}
                        </span>
                        <CopyIdButton value={u.user_id} />
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize text-[var(--text-primary)]">{u.account_status}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{u.city || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{u.map_visibility ? 'Visible' : 'Hidden'}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{!u.has_location ? 'Unavailable' : u.is_stale ? 'Stale' : 'Fresh'}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{formatRelative(u.location_updated_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/super-admin/users/${u.user_id}`} className="text-xs font-semibold text-[var(--purple-primary)] hover:underline">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'moderation' && (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-default)] text-xs uppercase text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Open Reports</th>
                <th className="px-4 py-3">Map Visibility</th>
                <th className="px-4 py-3">Last Update</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {(moderationQuery.data?.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-muted)]">
                    No suspended, banned, or reported users found.
                  </td>
                </tr>
              ) : (
                (moderationQuery.data?.data ?? []).map((u) => (
                  <tr key={u.user_id} className="transition hover:bg-[var(--bg-hover)]">
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                      <div className="flex items-center gap-1">
                        <span>{u.full_name}</span>
                        <CopyIdButton value={u.user_id} />
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize text-[var(--text-primary)]">{u.account_status}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{u.city}</td>
                    <td className="px-4 py-3 text-[var(--text-primary)]">{u.open_reports_count}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{u.map_visibility ? 'Visible' : 'Hidden'}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{formatRelative(u.location_updated_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/super-admin/users/${u.user_id}`} className="text-xs font-semibold text-[var(--purple-primary)] hover:underline">
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-6">
            {[
              { label: 'DAU Map Users', value: ov?.dau_map_users ?? 0 },
              { label: 'WAU Map Users', value: ov?.wau_map_users ?? 0 },
              { label: 'MAU Map Users', value: ov?.mau_map_users ?? 0 },
              { label: '24h Requests', value: ov?.daily_nearby_requests ?? 0 },
              { label: '24h Updates', value: ov?.daily_location_updates ?? 0 },
              { label: 'Update Failure %', value: `${ov?.location_failure_rate_pct ?? 0}%` },
            ].map((item) => (
              <div key={item.label} className="surface-card p-4">
                <div className="text-xs text-[var(--text-secondary)]">{item.label}</div>
                <div className="tabular-nums mt-1.5 text-2xl font-bold text-[var(--text-primary)]">{item.value}</div>
              </div>
            ))}
          </div>
          <div className="surface-card p-5">
            <h2 className="mb-4 text-base font-bold text-[var(--text-primary)]">14-Day Map Activity</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ov?.daily_activity ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#23232B' : '#EBEBEF'} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: isDark ? '#9CA3AF' : '#6B7280' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: isDark ? '#9CA3AF' : '#6B7280' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#121216' : '#FFFFFF',
                      borderColor: isDark ? '#23232B' : '#EBEBEF',
                      color: isDark ? '#FAFAFC' : '#0D0D10',
                      borderRadius: '12px',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="discovery_requests" name="Nearby Requests" fill="#7B2CFF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="location_updates" name="Location Updates" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="active_map_users" name="Active Users" fill="#EC4899" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'config' && (
        <div className="surface-card max-w-2xl space-y-5 p-6">
          {!canEditConfig && (
            <div
              className="rounded-xl border px-4 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--status-warning-bg)',
                borderColor: 'var(--status-warning)',
                color: 'var(--status-warning)',
              }}
            >
              Only Super Admins can modify Map Discovery settings. Values are shown read-only.
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-center justify-between rounded-xl border border-[var(--border-default)] p-3 text-sm text-[var(--text-primary)] sm:col-span-2">
              <span className="font-medium">Map Feature Enabled</span>
              <input
                type="checkbox"
                disabled={!canEditConfig}
                checked={Boolean(configDraft.map_feature_enabled ?? true)}
                onChange={(e) => setConfigDraft((d) => ({ ...d, map_feature_enabled: e.target.checked }))}
                className="h-4 w-4 accent-[var(--purple-primary)]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[var(--border-default)] p-3 text-sm text-[var(--text-primary)] sm:col-span-2">
              <span className="font-medium">Default Map Visibility (new users)</span>
              <input
                type="checkbox"
                disabled={!canEditConfig}
                checked={Boolean(configDraft.map_default_visibility ?? true)}
                onChange={(e) => setConfigDraft((d) => ({ ...d, map_default_visibility: e.target.checked }))}
                className="h-4 w-4 accent-[var(--purple-primary)]"
              />
            </label>
            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="font-medium text-[var(--text-secondary)]">Active MapLibre Style URL</span>
              <input
                type="url"
                disabled={!canEditConfig}
                value={String(configDraft.map_style_url ?? DEFAULT_STYLE_URL)}
                onChange={(e) => setConfigDraft((d) => ({ ...d, map_style_url: e.target.value }))}
                className={`${inputClass} w-full font-mono`}
              />
            </label>
            {[
              { key: 'map_default_radius_km', label: 'Default Radius (km)', min: 1, max: 250 },
              { key: 'map_max_radius_km', label: 'Max Radius (km)', min: 1, max: 250 },
              { key: 'map_location_freshness_hours', label: 'Freshness Threshold (hours)', min: 1, max: 720 },
              { key: 'map_min_movement_meters', label: 'Min Movement (m)', min: 10, max: 5000 },
              { key: 'map_update_min_interval_seconds', label: 'Update Interval (sec)', min: 15, max: 3600 },
              { key: 'map_obfuscation_meters', label: 'Obfuscation Radius (m)', min: 150, max: 1500 },
              { key: 'map_rate_limit_per_min', label: 'Rate Limit (req/min/user)', min: 5, max: 120 },
            ].map((field) => (
              <label key={field.key} className="space-y-1 text-sm">
                <span className="font-medium text-[var(--text-secondary)]">{field.label}</span>
                <input
                  type="number"
                  disabled={!canEditConfig}
                  min={field.min}
                  max={field.max}
                  value={Number((configDraft as Record<string, unknown>)[field.key] ?? 0)}
                  onChange={(e) => setConfigDraft((d) => ({ ...d, [field.key]: Number(e.target.value) }))}
                  className={`${inputClass} w-full`}
                />
              </label>
            ))}
          </div>
          {canEditConfig && (
            <button
              type="button"
              disabled={saveConfigMutation.isPending}
              onClick={() => saveConfigMutation.mutate(configDraft)}
              className="cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
              style={{ background: 'var(--purple-gradient)' }}
            >
              {saveConfigMutation.isPending ? 'Saving...' : 'Save Map Configuration'}
            </button>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-default)] text-xs uppercase text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Admin ID</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Changes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {(auditQuery.data?.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[var(--text-muted)]">
                    No map configuration changes logged yet.
                  </td>
                </tr>
              ) : (
                (auditQuery.data?.data ?? []).map((log) => (
                  <tr key={log.id} className="transition hover:bg-[var(--bg-hover)]">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[var(--text-muted)]">
                      {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--text-primary)]">
                      {log.actor_user_id?.slice(0, 8) ?? 'system'}
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{log.action}</td>
                    <td className="max-w-md truncate px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                      {JSON.stringify(log.after_state ?? {})}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
