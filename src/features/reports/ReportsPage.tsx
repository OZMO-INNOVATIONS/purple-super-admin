import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { Field, Select, Textarea } from '@/components/ui/Input';
import { DetailDrawer } from '@/components/ui/Modal';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { reportReviewSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AdminReportItem, ReportEvidenceItem, ReportStatus } from '@/types/api';
import { formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 25;
type ReviewValues = z.infer<typeof reportReviewSchema>;

export function ReportsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<ReportStatus | ''>('submitted');
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['reports', { status, offset }],
    queryFn: ({ signal }) =>
      adminApi.listReports({ status: status || undefined, limit: PAGE_SIZE, offset }, signal),
  });

  const detailQuery = useQuery({
    queryKey: ['reports', 'detail', selectedId],
    queryFn: ({ signal }) => adminApi.getReport(selectedId!, signal).then((r) => r.data),
    enabled: Boolean(selectedId),
    staleTime: 0, // Always fetch fresh 300s signed evidence URLs
  });

  const form = useForm<ReviewValues>({
    resolver: zodResolver(reportReviewSchema),
    defaultValues: { decision: 'valid', notes: '' },
  });

  const reviewMutation = useMutation({
    mutationFn: (values: ReviewValues) => adminApi.reviewReport(selectedId!, values),
    onSuccess: async (res) => {
      const banEval = res.data.ban_evaluation;
      if (banEval?.auto_banned) {
        toast.toast({
          variant: 'warning',
          title: 'Report marked valid — AUTO-BAN TRIGGERED',
          description: `User reached ${banEval.valid_distinct_reports}/${banEval.threshold} distinct valid reports and was automatically banned.`,
        });
      } else {
        toast.success(
          'Report reviewed',
          banEval
            ? `Valid distinct reports: ${banEval.valid_distinct_reports}/${banEval.threshold}.`
            : 'Moderation decision logged.',
        );
      }
      setSelectedId(null);
      form.reset({ decision: 'valid', notes: '' });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['reports'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics', 'summary'] }),
        queryClient.invalidateQueries({ queryKey: ['users'] }),
        queryClient.invalidateQueries({ queryKey: ['moderation-actions'] }),
      ]);
    },
    onError: (err) => toast.error('Report review failed', normalizeErrorMessage(err)),
  });

  const columns = useMemo<ColumnDef<AdminReportItem, unknown>[]>(
    () => [
      {
        accessorKey: 'reason',
        header: 'Reason',
        cell: ({ row }) => (
          <div>
            <p className="font-medium capitalize text-[var(--text-primary)]">
              {String(row.original.reason).replace(/_/g, ' ')}
            </p>
            <p className="font-mono text-[11px] text-[var(--text-muted)]">
              Report {truncateId(row.original.id, 10)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'reported_user_id',
        header: 'Reported User',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link
              to={`/super-admin/users/${row.original.reported_user_id}`}
              onClick={(e) => e.stopPropagation()}
              className="font-mono text-xs text-[var(--purple-primary)] hover:underline"
            >
              {truncateId(row.original.reported_user_id, 12)}
            </Link>
            <CopyIdButton value={row.original.reported_user_id} />
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'created_at',
        header: 'Submitted',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-[var(--text-secondary)]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        id: 'review',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              variant="ghost"
              size="xs"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedId(row.original.id);
              }}
            >
              Inspect
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  const reports = listQuery.data?.data ?? [];
  const detail = detailQuery.data;
  const evidenceItems = useMemo<ReportEvidenceItem[]>(() => {
    if (!detail) return [];
    if (Array.isArray(detail.evidence)) return detail.evidence;
    if (Array.isArray(detail.evidence_urls)) {
      return detail.evidence_urls.map((url, idx) => ({ id: String(idx), signed_url: url }));
    }
    return [];
  }, [detail]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports Queue"
        description="Review user reports with 300-second signed evidence URLs. Three distinct valid reports trigger automatic banning."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={listQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void listQuery.refetch()}
          >
            Refresh
          </Button>
        }
      />

      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap gap-1.5">
          {(['submitted', 'under_review', 'valid', 'dismissed', 'abusive', ''] as const).map((st) => (
            <button
              key={st || 'all'}
              type="button"
              onClick={() => {
                setStatus(st);
                setOffset(0);
              }}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                status === st
                  ? 'bg-[var(--purple-light)] text-[var(--purple-dark)] dark:text-[#D1C0FF]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {st ? st.replace(/_/g, ' ') : 'All'}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <Lock className="h-3 w-3 text-[var(--purple-primary)]" />
          Auto-ban threshold: 3 distinct valid reports
        </span>
      </div>

      {listQuery.isError ? (
        <ErrorState
          title="Unable to load reports"
          message={normalizeErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : (
        <DataTable
          data={reports}
          columns={columns}
          loading={listQuery.isLoading}
          onRowClick={(row) => setSelectedId(row.id)}
          emptyTitle="No reports in this queue"
          emptyDescription="Reports matching the selected status filter will appear here."
          pagination={{ offset, limit: PAGE_SIZE, total: listQuery.data?.meta?.total, onOffsetChange: setOffset }}
        />
      )}

      <DetailDrawer
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title="Report Investigation"
        subtitle={selectedId ?? ''}
        footer={
          can('reports:review') && detail ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setSelectedId(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={reviewMutation.isPending}
                onClick={form.handleSubmit((v) => reviewMutation.mutate(v))}
              >
                Submit decision
              </Button>
            </>
          ) : undefined
        }
      >
        {detailQuery.isLoading ? (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
            <div className="h-44 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          </div>
        ) : detailQuery.isError ? (
          <ErrorState
            message={normalizeErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detail ? (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4">
              <div className="space-y-1 text-xs">
                <p className="font-semibold capitalize text-[var(--text-primary)]">
                  {String(detail.reason).replace(/_/g, ' ')}
                </p>
                <p className="text-[var(--text-secondary)]">{detail.description || 'No description provided.'}</p>
                <p className="pt-1 text-[11px] text-[var(--text-muted)]">
                  Reported user:{' '}
                  <Link
                    to={`/super-admin/users/${detail.reported_user_id}`}
                    className="font-mono text-[var(--purple-primary)] hover:underline"
                  >
                    {detail.reported_user_id}
                  </Link>
                </p>
              </div>
              <StatusBadge status={detail.status} />
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">
                Evidence Files ({evidenceItems.length})
              </h3>
              {evidenceItems.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No evidence files uploaded.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {evidenceItems.map((item, idx) => {
                    const src = item.signed_url || item.url;
                    return src ? (
                      <a
                        key={item.id ?? idx}
                        href={src}
                        target="_blank"
                        rel="noreferrer"
                        className="group overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)]"
                      >
                        <img
                          src={src}
                          alt={`Evidence ${idx + 1}`}
                          className="h-40 w-full object-cover transition group-hover:scale-[1.02]"
                        />
                      </a>
                    ) : null;
                  })}
                </div>
              )}
            </div>

            {can('reports:review') && (
              <div className="space-y-4 border-t border-[var(--border-default)] pt-4">
                <div className="flex items-start gap-2.5 rounded-lg border border-[#F5DFB0] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--text-primary)] dark:border-[#4A381B]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]" />
                  <span>
                    Marking a report <strong>valid</strong> immediately runs{' '}
                    <code>evaluate_auto_ban(reported_user_id)</code> on the backend.
                  </span>
                </div>
                <Field label="Decision" required>
                  <Select {...form.register('decision')}>
                    <option value="valid">Valid (counts toward auto-ban)</option>
                    <option value="dismissed">Dismissed</option>
                    <option value="abusive">Abusive / False report</option>
                  </Select>
                </Field>
                <Field label="Review Notes" required error={form.formState.errors.notes?.message}>
                  <Textarea
                    placeholder="Document your evidence verification findings…"
                    {...form.register('notes')}
                  />
                </Field>
              </div>
            )}

            {!can('reports:review') && (
              <div className="flex items-center gap-2 rounded-lg bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                <ShieldAlert className="h-4 w-4" />
                Your role has read-only access to reports.
              </div>
            )}
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}
