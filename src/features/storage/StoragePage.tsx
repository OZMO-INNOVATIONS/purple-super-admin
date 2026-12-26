import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Flag,
  HardDrive,
  Lock,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { BackendGapBanner, KpiCard, PageHeader } from '@/components/ui/States';
import { adminApi } from '@/services/api/adminApi';
import { formatNumber } from '@/utils/format';

export function StoragePage() {
  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: ({ signal }) => adminApi.analyticsSummary(signal).then((r) => r.data),
  });

  const s = summaryQuery.data;

  const buckets = [
    {
      name: 'verification-media',
      label: 'Live Verification Photos',
      visibility: 'Private',
      ttl: '180s signed URL',
      description: 'Selfie/liveness captures reviewed by verification reviewers.',
      path: '/super-admin/verification',
      countLabel: `${formatNumber(s?.pending_verifications)} pending`,
      icon: UserCheck,
    },
    {
      name: 'report-evidence',
      label: 'Report Evidence Files',
      visibility: 'Private',
      ttl: '300s signed URL',
      description: 'Screenshots and attachments uploaded with user safety reports.',
      path: '/super-admin/reports',
      countLabel: `${formatNumber(s?.open_reports)} open reports`,
      icon: Flag,
    },
    {
      name: 'profile-photos',
      label: 'User Profile Photos',
      visibility: 'Managed',
      ttl: 'Per-user access',
      description: 'Primary and gallery profile media visible inside user inspection.',
      path: '/super-admin/users',
      countLabel: `${formatNumber(s?.active_users)} active users`,
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Storage & Media Vault"
        description="Overview of PURPLE storage buckets and short-lived signed URL access controls."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={summaryQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void summaryQuery.refetch()}
          >
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Pending Verification Media"
          value={formatNumber(s?.pending_verifications)}
          icon={UserCheck}
          tone="purple"
          loading={summaryQuery.isLoading}
        />
        <KpiCard
          label="Open Report Evidence"
          value={formatNumber(s?.open_reports)}
          icon={Flag}
          tone="danger"
          loading={summaryQuery.isLoading}
        />
        <KpiCard
          label="Active Profile Accounts"
          value={formatNumber(s?.active_users)}
          icon={Users}
          tone="success"
          loading={summaryQuery.isLoading}
        />
        <KpiCard
          label="Signed URL Policy"
          value="180s / 300s"
          sublabel="Private bucket TTL"
          icon={Lock}
          tone="warning"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {buckets.map((bucket) => {
          const Icon = bucket.icon;
          return (
            <div key={bucket.name} className="surface-card surface-card-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--purple-light)] text-[var(--purple-primary)]">
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <Badge tone="purple">{bucket.visibility}</Badge>
              </div>

              <h2 className="mt-4 text-sm font-semibold text-[var(--text-primary)]">{bucket.label}</h2>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">{bucket.name}</p>
              <p className="mt-2 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {bucket.description}
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-default)] pt-3.5 text-xs">
                <span className="text-[var(--text-muted)]">{bucket.ttl}</span>
                <Link
                  to={bucket.path}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--purple-primary)] hover:underline"
                >
                  Open
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                {bucket.countLabel}
              </p>
            </div>
          );
        })}
      </div>

      <div className="surface-card flex items-start gap-3.5 p-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-primary)]">
          <HardDrive className="h-4 w-4" />
        </span>
        <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)]">Security Enforcement</p>
          <p className="mt-1">
            Private buckets never expose permanent public URLs in the admin panel. Every verification
            capture and report attachment is fetched via a short-lived signed URL generated by the
            backend Edge Function and logged for audit compliance.
          </p>
        </div>
      </div>

      <BackendGapBanner
        title="Bucket Size & Direct File Browser Endpoints Pending"
        description="Your current Edge Function exposes signed URLs through verification and report detail routes. Add the endpoints below to display live byte usage, file counts, and storage quota breakdowns."
        missingEndpoints={[
          'GET /admin/storage/buckets',
          'GET /admin/storage/usage',
          'GET /admin/system-health',
        ]}
      />
    </div>
  );
}
