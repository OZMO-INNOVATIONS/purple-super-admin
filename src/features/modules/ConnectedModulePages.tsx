import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, ArrowRight, Bell, Compass, Flag, HeartHandshake, MessageSquare, PhoneCall, Shield, Video } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { BackendGapBanner, KpiCard, PageHeader } from '@/components/ui/States';
import { env } from '@/constants/env';
import { adminApi } from '@/services/api/adminApi';
import { formatDateTime, formatNumber } from '@/utils/format';

export function AnalyticsPage() {
  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: ({ signal }) => adminApi.analyticsSummary(signal).then((r) => r.data),
  });
  const s = summaryQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reporting"
        description="Live summary snapshot from GET /admin/analytics/summary with transparent API gap visibility."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Active Users" value={formatNumber(s?.active_users)} loading={summaryQuery.isLoading} tone="purple" />
        <KpiCard label="Active Matches" value={formatNumber(s?.active_matches)} loading={summaryQuery.isLoading} tone="success" />
        <KpiCard label="Active Subscriptions" value={formatNumber(s?.active_subscriptions)} loading={summaryQuery.isLoading} tone="purple" />
        <KpiCard label="Banned Users" value={formatNumber(s?.banned_users)} loading={summaryQuery.isLoading} tone="danger" />
      </div>
      <BackendGapBanner
        title="Cohort, Retention & Revenue Time-Series Endpoints Pending"
        description="The existing Edge Function exposes GET /admin/analytics/summary. Add dedicated endpoints below to power DAU/WAU/MAU curves, MRR, ARPPU, churn, geographic heatmaps, and server-side PDF/CSV exports."
        missingEndpoints={[
          'GET /admin/analytics/timeseries',
          'GET /admin/analytics/retention',
          'GET /admin/analytics/revenue',
          'GET /admin/analytics/export',
        ]}
      />
    </div>
  );
}

export function MatchingPage() {
  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: ({ signal }) => adminApi.analyticsSummary(signal).then((r) => r.data),
  });
  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: ({ signal }) => adminApi.listPlans(signal).then((r) => r.data),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matching Operations"
        description="Monitor active matches and configure daily matching quotas through plan entitlements."
        actions={
          <Link to="/super-admin/plans">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Configure plan limits
            </Button>
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label="Active Matches"
          value={formatNumber(summaryQuery.data?.active_matches)}
          icon={HeartHandshake}
          tone="success"
          loading={summaryQuery.isLoading}
        />
        <KpiCard
          label="Configured Plans"
          value={formatNumber(plansQuery.data?.length)}
          sublabel="With matching quotas"
          loading={plansQuery.isLoading}
        />
        <KpiCard
          label="Default Free Limit"
          value={
            plansQuery.data?.find((p) => (p.code ?? '').toLowerCase().includes('free'))?.entitlements
              ?.daily_matching_actions_limit ?? 20
          }
          sublabel="Daily actions / day"
        />
      </div>
      <BackendGapBanner
        title="Extended Matching Telemetry Pending"
        description="Per-plan daily matching quotas are live via GET /admin/plans and PUT /admin/plans/:id/entitlements. Daily likes, unmatches, and pool-exhaustion metrics require dedicated endpoints."
        missingEndpoints={['GET /admin/matching/stats', 'GET /admin/matching/unmatches']}
      />
    </div>
  );
}

export function DiscoveryPage() {
  const queryClient = useQueryClient();
  const healthQuery = useQuery({
    queryKey: ['location', 'health'],
    refetchInterval: 10_000,
    queryFn: ({ signal }) => adminApi.getLocationHealth(signal).then((r) => r.data),
  });
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => adminApi.listSettings(signal).then((r) => r.data),
  });

  const updateSettingMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) =>
      adminApi.updateSetting(key, { value }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['location', 'health'] });
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
  });

  const h = healthQuery.data;
  const discoverySettings = (settingsQuery.data ?? []).filter((s) => {
    const k = s.key.toLowerCase();
    return k.includes('discovery') || k.includes('location') || k.includes('verification');
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discovery & GPS Location Health"
        description="Aggregate PostGIS location metrics and global radius controls. Exact user GPS coordinates are never exposed in the admin dashboard."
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
          loading={healthQuery.isLoading}
          tone="success"
        />
        <KpiCard
          label="Hidden Visibility"
          value={formatNumber(h?.hidden_users)}
          loading={healthQuery.isLoading}
        />
        <KpiCard
          label="Stale Locations (>6h)"
          value={formatNumber(h?.stale_locations)}
          loading={healthQuery.isLoading}
          tone={(h?.stale_locations ?? 0) > 0 ? 'warning' : 'default'}
        />
      </div>

      {h && (
        <div className="surface-card p-5 space-y-4">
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
              Displays reverse-geocoded city/state, GPS accuracy, visibility, and timestamp (no pinpoint street coordinates).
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
                    No live GPS location updates received yet. Open the app and enable location to see updates here.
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

export function MessagingPage() {
  const queryClient = useQueryClient();
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: ({ signal }) => adminApi.listPlans(signal).then((r) => r.data),
  });
  const callsQuery = useQuery({
    queryKey: ['admin-calls', flaggedOnly],
    queryFn: ({ signal }) =>
      adminApi.listCalls({ flagged: flaggedOnly, limit: 50, offset: 0 }, signal).then((r) => r.data),
  });

  const flagMutation = useMutation({
    mutationFn: ({ id, nextFlag }: { id: string; nextFlag: boolean }) =>
      adminApi.flagCall(id, {
        reported_flag: nextFlag,
        reason: nextFlag ? 'Flagged by admin from call monitor' : 'Flag cleared after review',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-calls'] }),
  });

  const freePlan = plansQuery.data?.find((p) => (p.code ?? '').toLowerCase().includes('free'));
  const calls = callsQuery.data ?? [];
  const flaggedCount = calls.filter((c) => c.reported_flag).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messaging & WebRTC Call Monitor"
        description="Live messaging quotas plus metadata-only monitoring for 1-to-1 WebRTC audio/video calls. No audio or video recordings are stored by default."
        actions={
          <Link to="/super-admin/plans">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Edit quotas
            </Button>
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <KpiCard
          label="Free Recipients / Day"
          value={freePlan?.entitlements?.daily_message_recipients_limit ?? 3}
          icon={MessageSquare}
          tone="purple"
        />
        <KpiCard
          label="Free Texts / Recipient"
          value={freePlan?.entitlements?.daily_text_messages_per_recipient ?? 3}
          tone="default"
        />
        <KpiCard
          label="Recent Calls"
          value={formatNumber(calls.length)}
          icon={PhoneCall}
          sublabel="Metadata only (no recordings)"
          loading={callsQuery.isLoading}
        />
        <KpiCard
          label="Flagged Calls"
          value={formatNumber(flaggedCount)}
          icon={Flag}
          tone={flaggedCount > 0 ? 'danger' : 'success'}
        />
      </div>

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
                <th className="px-4 py-2.5 font-medium text-right">Abuse Action</th>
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
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-secondary)]">
                    <div>{c.caller_id.slice(0, 8)}…</div>
                    <div className="text-[var(--text-muted)]">→ {c.callee_id.slice(0, 8)}…</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.reported_flag ? 'flagged' : c.status} />
                    {c.report_reason && (
                      <div className="mt-1 max-w-[160px] truncate text-[10px] text-[var(--text-muted)]">
                        {c.report_reason}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[var(--text-primary)]">
                    {c.duration_seconds}s
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-muted)]">
                    {c.ice_server_mode ?? 'stun_only'}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    {formatDateTime(c.created_at)}
                  </td>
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
    </div>
  );
}

export function NotificationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Push Notifications & Campaigns"
        description="Firebase Cloud Messaging broadcast management, templates, and delivery history."
      />
      <BackendGapBanner
        title="Notification Management Endpoints Required"
        description="No /admin/notifications routes are exposed in the current PURPLE Super Admin Edge Function API specification. Implement these secure backend endpoints before enabling campaign dispatch from this console."
        missingEndpoints={[
          'GET /admin/notifications',
          'POST /admin/notifications/send',
          'GET /admin/notifications/templates',
          'GET /admin/notifications/delivery-reports',
        ]}
      />
      <div className="surface-card flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--purple-light)] text-[var(--purple-primary)]">
          <Bell className="h-5 w-5" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
          Awaiting Backend FCM Endpoints
        </h3>
        <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
          Per strict API policy, no mock campaign sends or fake delivery logs are shown in production.
        </p>
      </div>
    </div>
  );
}

export function SystemHealthPage() {
  const meQuery = useQuery({
    queryKey: ['health', 'me'],
    queryFn: ({ signal }) => adminApi.me(signal),
    refetchInterval: 30_000,
  });
  const summaryQuery = useQuery({
    queryKey: ['health', 'summary'],
    queryFn: ({ signal }) => adminApi.analyticsSummary(signal),
    refetchInterval: 30_000,
  });

  const apiHealthy = meQuery.isSuccess && summaryQuery.isSuccess;

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Health"
        description="Live connectivity checks against the configured Supabase Auth and Super Admin Edge Function."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <Activity className="h-4 w-4 text-[var(--purple-primary)]" />
              Admin Edge Function
            </span>
            <StatusBadge status={meQuery.isLoading ? 'processing' : apiHealthy ? 'active' : 'error'} />
          </div>
          <p className="mt-3 truncate font-mono text-[11px] text-[var(--text-muted)]">
            {env.apiBaseUrl || 'VITE_API_BASE_URL not set'}
          </p>
        </div>
        <div className="surface-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Supabase Auth</span>
            <StatusBadge status={env.isSupabaseConfigured ? 'active' : 'disabled'} />
          </div>
          <p className="mt-3 truncate font-mono text-[11px] text-[var(--text-muted)]">
            {env.supabaseUrl || 'VITE_SUPABASE_URL not set'}
          </p>
        </div>
        <div className="surface-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Environment</span>
            <StatusBadge status="active" />
          </div>
          <p className="mt-3 font-mono text-xs uppercase text-[var(--text-primary)]">{env.appEnv}</p>
        </div>
      </div>
      <BackendGapBanner
        title="Infrastructure Telemetry Endpoints Pending"
        description="Connectivity to /admin/me and /admin/analytics/summary is live above. Latency percentiles, webhook failure counts, Storage usage, Razorpay status, and LiveKit health require a dedicated /admin/system-health endpoint."
        missingEndpoints={['GET /admin/system-health', 'GET /admin/webhooks/failed']}
      />
    </div>
  );
}

export function SecurityPage() {
  const auditQuery = useQuery({
    queryKey: ['audit-logs', 'security'],
    queryFn: ({ signal }) => adminApi.listAuditLogs({ limit: 15, offset: 0 }, signal).then((r) => r.data),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Center"
        description="RBAC enforcement overview and recent privileged audit events."
        actions={
          <Link to="/super-admin/audit-logs">
            <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Full audit logs
            </Button>
          </Link>
        }
      />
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
            Immutable append-only <code>admin_audit_logs</code>
          </li>
          <li className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            180s signed URLs for verification photos, 300s for report evidence
          </li>
          <li className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            Zero service-role or private provider keys in frontend bundle
          </li>
        </ul>
      </div>
      <div className="surface-card overflow-hidden">
        <div className="border-b border-[var(--border-default)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Latest Security Events</h2>
        </div>
        <ul className="divide-y divide-[var(--border-default)]">
          {(auditQuery.data ?? []).map((item) => (
            <li key={item.id} className="flex items-center justify-between px-5 py-3 text-xs">
              <span className="font-mono text-[var(--text-primary)]">{item.action}</span>
              <span className="text-[var(--text-muted)]">{item.resource_type ?? 'system'}</span>
            </li>
          ))}
          {!auditQuery.isLoading && (!auditQuery.data || auditQuery.data.length === 0) && (
            <li className="px-5 py-8 text-center text-xs text-[var(--text-secondary)]">
              No recent security events.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
