import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowRight, Bell, Compass, HeartHandshake, MessageSquare, Shield } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { BackendGapBanner, KpiCard, PageHeader } from '@/components/ui/States';
import { env } from '@/constants/env';
import { adminApi } from '@/services/api/adminApi';
import { formatNumber } from '@/utils/format';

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
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => adminApi.listSettings(signal).then((r) => r.data),
  });
  const discoverySettings = (settingsQuery.data ?? []).filter((s) =>
    s.key.toLowerCase().includes('discovery') || s.key.toLowerCase().includes('verification'),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discovery Configuration"
        description="Live discovery & verification rules sourced from GET /admin/settings."
        actions={
          <Link to="/super-admin/settings">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Edit settings
            </Button>
          </Link>
        }
      />
      <div className="surface-card divide-y divide-[var(--border-default)]">
        {discoverySettings.length === 0 ? (
          <div className="flex items-center gap-3 p-6 text-xs text-[var(--text-secondary)]">
            <Compass className="h-4 w-4 text-[var(--purple-primary)]" />
            <span>
              {settingsQuery.isLoading
                ? 'Loading discovery settings…'
                : 'No discovery-prefixed keys returned yet. Manage all keys in Platform Settings.'}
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
      <BackendGapBanner
        title="Discovery Pool Analytics Pending"
        description="Discovery cooldown and verification requirement settings are live. Regional pool exhaustion and radius distribution telemetry require a new backend endpoint."
        missingEndpoints={['GET /admin/discovery/stats']}
      />
    </div>
  );
}

export function MessagingPage() {
  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: ({ signal }) => adminApi.listPlans(signal).then((r) => r.data),
  });
  const freePlan = plansQuery.data?.find((p) => (p.code ?? '').toLowerCase().includes('free'));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messaging Policies & Controls"
        description="Live free/premium messaging quotas sourced from GET /admin/plans. Private messages remain strictly access-controlled."
        actions={
          <Link to="/super-admin/plans">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Edit quotas
            </Button>
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
          label="Private Chat Access"
          value="Restricted"
          sublabel="Purpose-bound audited access only"
          tone="warning"
        />
      </div>
      <BackendGapBanner
        title="Messaging Volume & Delivery Telemetry Pending"
        description="Plan-level messaging quotas are live. Total message volume, delivery failures, and active conversation counts require dedicated read-only telemetry endpoints."
        missingEndpoints={['GET /admin/messaging/stats', 'GET /admin/messaging/delivery-failures']}
      />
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
