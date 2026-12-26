import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Camera,
  Database,
  FileAudio,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Info,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react';
import { useToast } from '@/app/providers/ToastProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, KpiCard, PageHeader } from '@/components/ui/States';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { StorageFileItem } from '@/types/api';
import { formatDateTime, formatNumber } from '@/utils/format';

const PAGE_SIZE = 20;
const PIE_COLORS = ['#7C3AED', '#A78BFA', '#EC4899', '#10B981', '#F59E0B', '#64748B'];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function categoryIcon(cat: string) {
  switch (cat) {
    case 'Profile Photos':
      return ImageIcon;
    case 'Profile Thumbnails':
      return ImageIcon;
    case 'Chat Images':
      return Camera;
    case 'Voice Messages':
      return FileAudio;
    case 'Audio / Video Attachments':
      return Video;
    default:
      return FolderOpen;
  }
}

export function StorageMonitoringPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [bucketFilter, setBucketFilter] = useState('');
  const [mimeFilter, setMimeFilter] = useState('');
  const [sortBy, setSortBy] = useState<'size_desc' | 'size_asc' | 'newest' | 'oldest'>('size_desc');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<StorageFileItem | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  const [configOpen, setConfigOpen] = useState(false);
  const [quotaGbInput, setQuotaGbInput] = useState('1');
  const [warnPctInput, setWarnPctInput] = useState('70');
  const [highPctInput, setHighPctInput] = useState('85');
  const [critPctInput, setCritPctInput] = useState('95');

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const overviewQuery = useQuery({
    queryKey: ['storage', 'overview'],
    refetchInterval: 60_000,
    queryFn: ({ signal }) => adminApi.getStorageOverview(signal).then((r) => r.data),
  });

  const filesQuery = useQuery({
    queryKey: ['storage', 'files', { bucketFilter, search, mimeFilter, sortBy, offset }],
    queryFn: ({ signal }) =>
      adminApi.listStorageFiles(
        {
          bucket_id: bucketFilter || undefined,
          search: search || undefined,
          mime_prefix: mimeFilter || undefined,
          sort_by: sortBy,
          limit: PAGE_SIZE,
          offset,
        },
        signal,
      ),
  });

  const snapshotMutation = useMutation({
    mutationFn: () => adminApi.recordStorageSnapshot(),
    onSuccess: async () => {
      toast.success('Snapshot recorded', 'Today’s storage usage snapshot has been saved.');
      await queryClient.invalidateQueries({ queryKey: ['storage', 'overview'] });
    },
    onError: (err) => toast.error('Snapshot failed', normalizeErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (payload: { bucket_id: string; path: string; reason: string }) =>
      adminApi.deleteStorageFile(payload),
    onSuccess: async () => {
      toast.success('File deleted', 'Object removed from Storage and logged in audit trail.');
      setDeleteTarget(null);
      setDeleteReason('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['storage', 'overview'] }),
        queryClient.invalidateQueries({ queryKey: ['storage', 'files'] }),
      ]);
    },
    onError: (err) => toast.error('Delete failed', normalizeErrorMessage(err)),
  });

  const saveConfigMutation = useMutation({
    mutationFn: async () => {
      const quotaBytes = Math.max(10 * 1024 * 1024, Math.round(Number(quotaGbInput) * 1024 * 1024 * 1024));
      await Promise.all([
        adminApi.updateSetting('storage_quota_bytes', { value: quotaBytes }),
        adminApi.updateSetting('storage_alert_warning_pct', { value: Number(warnPctInput) }),
        adminApi.updateSetting('storage_alert_high_pct', { value: Number(highPctInput) }),
        adminApi.updateSetting('storage_alert_critical_pct', { value: Number(critPctInput) }),
      ]);
    },
    onSuccess: async () => {
      toast.success('Storage thresholds saved', 'Quota & alert levels updated and audited.');
      setConfigOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['storage', 'overview'] });
    },
    onError: (err) => toast.error('Save failed', normalizeErrorMessage(err)),
  });

  if (overviewQuery.isError) {
    return (
      <ErrorState
        title="Unable to load Storage Monitoring"
        message={normalizeErrorMessage(overviewQuery.error)}
        onRetry={() => void overviewQuery.refetch()}
      />
    );
  }

  const data = overviewQuery.data;
  const ov = data?.overview;
  const files = filesQuery.data?.data ?? [];
  const totalFilesCount = filesQuery.data?.meta?.total ?? 0;

  const openConfigModal = () => {
    if (data) {
      setQuotaGbInput((data.overview.quota_bytes / (1024 * 1024 * 1024)).toFixed(2).replace(/\.00$/, ''));
      setWarnPctInput(String(data.thresholds.warning_pct));
      setHighPctInput(String(data.thresholds.high_pct));
      setCritPctInput(String(data.thresholds.critical_pct));
    }
    setConfigOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supabase Storage Monitoring"
        description="Real-time object storage usage, bucket/category analytics, historical snapshots, and audited file management."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Settings2 className="h-3.5 w-3.5" />}
              onClick={openConfigModal}
            >
              Quota & Alerts
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Database className="h-3.5 w-3.5" />}
              loading={snapshotMutation.isPending}
              onClick={() => snapshotMutation.mutate()}
            >
              Record Snapshot
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              loading={overviewQuery.isFetching}
              onClick={() => {
                void overviewQuery.refetch();
                void filesQuery.refetch();
              }}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Threshold Alerts (70% / 85% / 95%) */}
      {(data?.alerts ?? []).map((alert, idx) => {
        const toneClass =
          alert.severity === 'critical'
            ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
            : alert.severity === 'high'
            ? 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300'
            : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300';
        return (
          <div
            key={idx}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${toneClass}`}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {alert.message} Current utilization: <strong>{alert.current_pct}%</strong>
            </span>
          </div>
        );
      })}

      {/* Source Transparency Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--purple-primary)]" />
        <div>
          <span className="font-semibold text-[var(--text-primary)]">Data Source Transparency:</span>{' '}
          {data?.billing_note ??
            'Object usage is queried directly from storage.objects. Quota & thresholds are stored in platform_settings.'}
        </div>
      </div>

      {/* 1. Storage Overview KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Storage Used"
          value={ov ? formatBytes(ov.total_bytes) : '—'}
          sublabel={ov ? `Source: ${ov.usage_source}` : undefined}
          icon={HardDrive}
          tone="purple"
          loading={overviewQuery.isLoading}
        />
        <KpiCard
          label="Project Quota"
          value={ov ? formatBytes(ov.quota_bytes) : '—'}
          sublabel={ov ? `Source: ${ov.quota_source}` : undefined}
          icon={Database}
          loading={overviewQuery.isLoading}
        />
        <KpiCard
          label="Remaining Storage"
          value={ov ? formatBytes(ov.remaining_bytes) : '—'}
          sublabel={ov ? `${ov.utilization_pct}% utilized` : undefined}
          tone={
            (ov?.utilization_pct ?? 0) >= (data?.thresholds.critical_pct ?? 95)
              ? 'danger'
              : (ov?.utilization_pct ?? 0) >= (data?.thresholds.warning_pct ?? 70)
              ? 'warning'
              : 'success'
          }
          loading={overviewQuery.isLoading}
        />
        <KpiCard
          label="Files / Buckets"
          value={ov ? `${formatNumber(ov.total_files)} / ${ov.total_buckets}` : '—'}
          sublabel={
            ov
              ? `${formatNumber(ov.monthly_uploads)} uploads this month (${ov.monthly_growth_pct >= 0 ? '+' : ''}${ov.monthly_growth_pct}%)`
              : undefined
          }
          icon={TrendingUp}
          loading={overviewQuery.isLoading}
        />
      </div>

      {/* Utilization Bar */}
      {ov && (
        <div className="surface-card p-5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              Storage Utilization ({ov.utilization_pct}%)
            </span>
            <span className="text-[var(--text-muted)]">
              Thresholds: {data?.thresholds.warning_pct}% · {data?.thresholds.high_pct}% ·{' '}
              {data?.thresholds.critical_pct}%
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className={`h-full rounded-full transition-all ${
                ov.utilization_pct >= (data?.thresholds.critical_pct ?? 95)
                  ? 'bg-red-500'
                  : ov.utilization_pct >= (data?.thresholds.high_pct ?? 85)
                  ? 'bg-orange-500'
                  : ov.utilization_pct >= (data?.thresholds.warning_pct ?? 70)
                  ? 'bg-amber-500'
                  : 'bg-[var(--purple-primary)]'
              }`}
              style={{ width: `${Math.min(100, Math.max(ov.total_bytes > 0 ? 1.5 : 0, ov.utilization_pct))}%` }}
            />
          </div>
        </div>
      )}

      {/* 2. Bucket-wise & Category Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">Bucket-wise Storage</h2>
          <div className="space-y-3">
            {(data?.buckets ?? []).map((b) => (
              <div key={b.bucket_id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[var(--text-primary)]">{b.bucket_id}</span>
                    <Badge tone={b.public ? 'warning' : 'purple'}>{b.public ? 'Public' : 'Private'}</Badge>
                  </div>
                  <span className="text-[var(--text-secondary)]">
                    {formatNumber(b.file_count)} files · <strong>{formatBytes(b.total_bytes)}</strong> ({b.pct_of_total}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-[var(--purple-primary)]"
                    style={{ width: `${Math.min(100, b.pct_of_total)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">Media Category Breakdown</h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(data?.categories ?? []).map((c) => {
              const Icon = categoryIcon(c.category);
              return (
                <div
                  key={c.category}
                  className="flex items-center gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--purple-light)] text-[var(--purple-primary)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{c.category}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {formatNumber(c.file_count)} files · {formatBytes(c.total_bytes)} ({c.pct_of_total}%)
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Storage Analytics Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="surface-card p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">Daily Uploads (Last 30 Days)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.daily_uploads ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip
                  formatter={(v: number, name: string) =>
                    name === 'bytes' ? formatBytes(v) : `${v} files`
                  }
                />
                <Area
                  type="monotone"
                  dataKey="uploads"
                  stroke="#7C3AED"
                  fill="#7C3AED"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">File Type Distribution</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.file_types ?? []}
                  dataKey="total_bytes"
                  nameKey="mimetype"
                  cx="50%"
                  cy="50%"
                  innerRadius={38}
                  outerRadius={66}
                >
                  {(data?.file_types ?? []).map((ft, idx) => (
                    <Cell key={ft.mimetype} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatBytes(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1">
            {(data?.file_types ?? []).slice(0, 4).map((ft, idx) => (
              <div key={ft.mimetype} className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {ft.mimetype}
                </span>
                <span className="font-mono text-[var(--text-primary)]">{formatBytes(ft.total_bytes)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monthly Uploads & Growth History */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">Monthly Uploads (6 Months)</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.monthly_uploads ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="uploads" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">Storage Growth History (Snapshots)</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.snapshots ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="snapshot_date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => formatBytes(Number(v))} />
                <Tooltip formatter={(v: number) => formatBytes(v)} />
                <Area
                  type="monotone"
                  dataKey="total_bytes"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. Secure File Browser & Management (Metadata Only — ZERO exposed private URLs) */}
      <div className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Storage File Browser (Metadata Only)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Private file URLs are never exposed. Deletions require explicit reason & are audit-logged.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search file path…"
                className="h-8 w-44 pl-8 text-xs"
              />
            </div>
            <Select
              value={bucketFilter}
              onChange={(e) => {
                setBucketFilter(e.target.value);
                setOffset(0);
              }}
              className="h-8 w-36 text-xs"
            >
              <option value="">All buckets</option>
              {(data?.buckets ?? []).map((b) => (
                <option key={b.bucket_id} value={b.bucket_id}>
                  {b.bucket_id}
                </option>
              ))}
            </Select>
            <Select
              value={mimeFilter}
              onChange={(e) => {
                setMimeFilter(e.target.value);
                setOffset(0);
              }}
              className="h-8 w-32 text-xs"
            >
              <option value="">All types</option>
              <option value="image/">Images</option>
              <option value="audio/">Audio / Voice</option>
              <option value="video/">Video</option>
              <option value="application/pdf">PDF</option>
            </Select>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-8 w-32 text-xs"
            >
              <option value="size_desc">Largest first</option>
              <option value="size_asc">Smallest first</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Bucket / Category</th>
                <th className="px-4 py-2.5 font-medium">Object Path</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Size</th>
                <th className="px-4 py-2.5 font-medium">Uploaded</th>
                <th className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {files.map((f) => (
                <tr key={`${f.bucket_id}/${f.name}`} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3">
                    <div className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                      {f.bucket_id}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">{f.category}</div>
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 font-mono text-[11px] text-[var(--text-secondary)]" title={f.name}>
                    {f.name}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{f.mimetype}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {formatBytes(f.size_bytes)}
                      </span>
                      {f.is_large && <Badge tone="danger">Large</Badge>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[var(--text-secondary)]">
                    {formatDateTime(f.created_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-red-600 hover:bg-red-500/10"
                      onClick={() => {
                        setDeleteTarget(f);
                        setDeleteReason('');
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
              {!filesQuery.isLoading && files.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-[var(--text-secondary)]">
                    No storage objects match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border-default)] px-5 py-3 text-xs text-[var(--text-secondary)]">
          <span>
            Showing {files.length === 0 ? 0 : offset + 1}–{offset + files.length} of {formatNumber(totalFilesCount)}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="xs"
              disabled={offset <= 0}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={offset + PAGE_SIZE >= totalFilesCount}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Storage Object"
        description="Permanent deletion from Supabase Storage. An immutable audit log entry will be recorded."
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 font-mono text-[11px]">
            <div>
              <strong>Bucket:</strong> {deleteTarget?.bucket_id}
            </div>
            <div className="break-all">
              <strong>Path:</strong> {deleteTarget?.name}
            </div>
            <div>
              <strong>Size:</strong> {deleteTarget ? formatBytes(deleteTarget.size_bytes) : '—'}
            </div>
          </div>
          <Field label="Deletion Reason (required, min 5 chars)">
            <Textarea
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="e.g., Policy-violating image / orphaned duplicate upload"
              rows={3}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleteMutation.isPending}
              disabled={deleteReason.trim().length < 5}
              onClick={() => {
                if (!deleteTarget) return;
                deleteMutation.mutate({
                  bucket_id: deleteTarget.bucket_id,
                  path: deleteTarget.name,
                  reason: deleteReason.trim(),
                });
              }}
            >
              Confirm Delete
            </Button>
          </div>
        </div>
      </Modal>

      {/* Quota & Alert Thresholds Modal */}
      <Modal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        title="Configure Storage Quota & Alerts"
        description="Values are stored in platform_settings and audited server-side."
      >
        <div className="space-y-4">
          <Field label="Project Storage Quota (GB)">
            <Input type="number" step="0.5" min="0.1" value={quotaGbInput} onChange={(e) => setQuotaGbInput(e.target.value)} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Warning (%)">
              <Input type="number" min="1" max="100" value={warnPctInput} onChange={(e) => setWarnPctInput(e.target.value)} />
            </Field>
            <Field label="High (%)">
              <Input type="number" min="1" max="100" value={highPctInput} onChange={(e) => setHighPctInput(e.target.value)} />
            </Field>
            <Field label="Critical (%)">
              <Input type="number" min="1" max="100" value={critPctInput} onChange={(e) => setCritPctInput(e.target.value)} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfigOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveConfigMutation.isPending}
              onClick={() => saveConfigMutation.mutate()}
            >
              Save Thresholds
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
