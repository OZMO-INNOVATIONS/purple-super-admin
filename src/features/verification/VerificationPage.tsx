import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import {
  AlertTriangle,
  Ban,
  Check,
  Clock,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShieldX,
  UserCheck,
  X,
} from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { DataTable } from '@/components/tables/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { Field, Select, Textarea } from '@/components/ui/Input';
import { DetailDrawer } from '@/components/ui/Modal';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { verificationReviewSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import { getSupabaseClient } from '@/services/supabase/client';
import type { AdminVerificationItem, VerificationStatus } from '@/types/api';
import { formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 25;
type ReviewFormValues = z.infer<typeof verificationReviewSchema>;

function signalTone(val?: string | null): 'success' | 'danger' | 'warning' | 'neutral' {
  if (val === 'passed' || val === 'matched' || val === 'clear' || val === 'approved') return 'success';
  if (val === 'failed' || val === 'mismatch' || val === 'suspected_spoof' || val === 'rejected' || val === 'revoked') return 'danger';
  if (val === 'needs_review' || val === 'manual_review') return 'warning';
  return 'neutral';
}

export function VerificationPage() {
  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<VerificationStatus | ''>('manual_review');
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const statsQuery = useQuery({
    queryKey: ['verifications', 'stats'],
    queryFn: ({ signal }) => adminApi.getVerificationStats(signal).then((r) => r.data),
    refetchInterval: 20_000,
  });

  const listQuery = useQuery({
    queryKey: ['verifications', { status, offset }],
    queryFn: ({ signal }) =>
      adminApi.listVerifications({ status: status || undefined, limit: PAGE_SIZE, offset }, signal),
  });

  const detailQuery = useQuery({
    queryKey: ['verifications', 'detail', selectedId],
    queryFn: ({ signal }) => adminApi.getVerification(selectedId!, signal).then((r) => r.data),
    enabled: Boolean(selectedId),
    staleTime: 0,
  });

  // Realtime sync on verification_submissions
  useEffect(() => {
    let client;
    try {
      client = getSupabaseClient();
    } catch {
      return;
    }
    const channel = client
      .channel('admin_verifications_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'verification_submissions' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['verifications'] });
          void queryClient.invalidateQueries({ queryKey: ['analytics', 'summary'] });
        },
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [queryClient]);

  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(verificationReviewSchema),
    defaultValues: { decision: 'approve', notes: '' },
  });

  const reviewMutation = useMutation({
    mutationFn: (values: ReviewFormValues) =>
      adminApi.reviewVerification(selectedId!, { decision: values.decision, notes: values.notes }),
    onSuccess: async (_res, values) => {
      toast.success(
        `Verification ${values.decision.replace(/_/g, ' ')}`,
        'Database updated, audit event logged, and user notified.',
      );
      setSelectedId(null);
      form.reset({ decision: 'approve', notes: '' });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['verifications'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics', 'summary'] }),
      ]);
    },
    onError: (err) => toast.error('Review failed', normalizeErrorMessage(err)),
  });

  const columns = useMemo<ColumnDef<AdminVerificationItem, unknown>[]>(
    () => [
      {
        accessorKey: 'user_id',
        header: 'Member',
        cell: ({ row }) => (
          <div>
            <p className="text-xs font-bold text-[var(--text-primary)]">
              {row.original.user?.full_name || row.original.user?.display_name || truncateId(row.original.user_id, 10)}
            </p>
            <div className="flex items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
              <span>{truncateId(row.original.user_id, 10)}</span>
              <CopyIdButton value={row.original.user_id} />
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'signals',
        header: 'AI Signals',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            <Badge tone={signalTone(row.original.liveness_status)}>
              Live: {row.original.liveness_status || 'pending'}
            </Badge>
            <Badge tone={signalTone(row.original.face_match_status)}>
              Match: {row.original.face_match_status || 'pending'}
            </Badge>
          </div>
        ),
      },
      {
        accessorKey: 'attempt_number',
        header: 'Try',
        cell: ({ row }) => (
          <span className="tabular-nums text-xs font-semibold text-[var(--text-secondary)]">
            #{row.original.attempt_number ?? 1}
          </span>
        ),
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
        id: 'action',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              variant="outline"
              size="xs"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedId(row.original.id);
              }}
            >
              Review
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  const stats = statsQuery.data;
  const items = listQuery.data?.data ?? [];
  const detail = detailQuery.data;
  const mediaUrl = detail?.signed_media_url || detail?.media_url;

  const filterTabs: Array<{ key: VerificationStatus | ''; label: string; count?: number }> = [
    { key: 'manual_review', label: 'Manual Review', count: stats?.manual_review_requests },
    { key: 'pending', label: 'Pending', count: stats?.pending_requests },
    { key: 'processing', label: 'Processing', count: stats?.processing_requests },
    { key: 'verified', label: 'Verified', count: stats?.total_verified_users },
    { key: 'rejected', label: 'Rejected', count: stats?.rejected_requests },
    { key: 'resubmission_required', label: 'Resubmission', count: stats?.resubmission_requests },
    { key: 'revoked', label: 'Revoked', count: stats?.revoked_requests },
    { key: '', label: 'All' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Face Verification & Liveness"
        description="Live-camera challenge submissions with private 180s signed URLs, side-by-side comparison, Realtime sync, and immutable audit events."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={listQuery.isFetching || statsQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => {
              void statsQuery.refetch();
              void listQuery.refetch();
            }}
          >
            Refresh
          </Button>
        }
      />

      {/* Live Bento KPI Row */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
        <div
          className="rounded-2xl p-4 text-white shadow-sm"
          style={{ background: 'var(--purple-gradient)' }}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-white/85">
            <span>Verified Users</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="tabular-nums mt-2 text-2xl font-extrabold">
            {stats?.total_verified_users ?? 0}
          </div>
          <div className="mt-1 text-[11px] font-medium text-white/80">
            {stats?.completion_pct ?? 0}% of total
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Manual Review</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="tabular-nums mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {stats?.manual_review_requests ?? 0}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Pending / Queue</span>
            <Clock className="h-4 w-4 text-blue-500" />
          </div>
          <div className="tabular-nums mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {(stats?.pending_requests ?? 0) + (stats?.processing_requests ?? 0)}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Rejected</span>
            <ShieldX className="h-4 w-4 text-red-500" />
          </div>
          <div className="tabular-nums mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {stats?.rejected_requests ?? 0}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Revoked</span>
            <Ban className="h-4 w-4 text-zinc-500" />
          </div>
          <div className="tabular-nums mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {stats?.revoked_requests ?? 0}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Total Reviews</span>
            <UserCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="tabular-nums mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {stats?.total_submissions ?? 0}
          </div>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3">
        <div className="flex flex-wrap gap-1.5">
          {filterTabs.map((ft) => {
            const active = status === ft.key;
            return (
              <button
                key={ft.key || 'all'}
                type="button"
                onClick={() => {
                  setStatus(ft.key);
                  setOffset(0);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition"
                style={
                  active
                    ? { background: 'var(--purple-gradient)', color: '#FFFFFF' }
                    : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }
                }
              >
                {ft.label}
                {typeof ft.count === 'number' && ft.count > 0 && (
                  <span
                    className="tabular-nums rounded-full px-1.5 py-0.5 text-[10px]"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'var(--bg-surface)',
                      color: active ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {ft.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
          <Lock className="h-3 w-3 text-[var(--purple-primary)]" />
          Private · 180s signed URLs · Realtime
        </span>
      </div>

      {listQuery.isError ? (
        <ErrorState
          title="Unable to load verification queue"
          message={normalizeErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : (
        <DataTable
          data={items}
          columns={columns}
          loading={listQuery.isLoading}
          onRowClick={(row) => setSelectedId(row.id)}
          emptyTitle="Queue is clear"
          emptyDescription="No verification submissions match this filter."
          pagination={{ offset, limit: PAGE_SIZE, total: listQuery.data?.meta?.total, onOffsetChange: setOffset }}
        />
      )}

      {/* Side-by-Side Reviewer Drawer */}
      <DetailDrawer
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title="AI Verification Review"
        subtitle={selectedId ?? ''}
        footer={
          can('verification:review') && detail ? (
            <div className="flex flex-wrap justify-end gap-2">
              {detail.status === 'verified' ? (
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Ban className="h-3.5 w-3.5" />}
                  loading={reviewMutation.isPending && form.getValues('decision') === 'revoke'}
                  onClick={() => {
                    form.setValue('decision', 'revoke');
                    void form.handleSubmit((v) => reviewMutation.mutate(v))();
                  }}
                >
                  Revoke Badge
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    loading={reviewMutation.isPending && form.getValues('decision') === 'request_resubmission'}
                    onClick={() => {
                      form.setValue('decision', 'request_resubmission');
                      void form.handleSubmit((v) => reviewMutation.mutate(v))();
                    }}
                  >
                    Resubmit
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<X className="h-3.5 w-3.5" />}
                    loading={reviewMutation.isPending && form.getValues('decision') === 'reject'}
                    onClick={() => {
                      form.setValue('decision', 'reject');
                      void form.handleSubmit((v) => reviewMutation.mutate(v))();
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    variant="success"
                    size="sm"
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    loading={reviewMutation.isPending && form.getValues('decision') === 'approve'}
                    onClick={() => {
                      form.setValue('decision', 'approve');
                      void form.handleSubmit((v) => reviewMutation.mutate(v))();
                    }}
                  >
                    Approve & Verify
                  </Button>
                </>
              )}
            </div>
          ) : undefined
        }
      >
        {detailQuery.isLoading ? (
          <div className="space-y-4">
            <div className="aspect-[4/3] animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
            <div className="h-24 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          </div>
        ) : detailQuery.isError ? (
          <ErrorState
            message={normalizeErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detail ? (
          <div className="space-y-5">
            {/* Side-by-side Live Selfie vs Profile Gallery */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Live Verification Selfie
                </p>
                <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)]">
                  {mediaUrl ? (
                    <img
                      src={mediaUrl}
                      alt="Live verification capture"
                      className="h-64 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-64 items-center justify-center text-xs text-[var(--text-muted)]">
                      Signed selfie URL unavailable
                    </div>
                  )}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Existing Profile Photos ({detail.profile_photos?.length ?? 0})
                </p>
                <div className="grid h-64 grid-cols-2 gap-1.5 overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1.5">
                  {(detail.profile_photos ?? []).length === 0 ? (
                    <div className="col-span-2 flex items-center justify-center text-xs text-[var(--text-muted)]">
                      No profile photos uploaded yet
                    </div>
                  ) : (
                    (detail.profile_photos ?? []).map((ph) => (
                      <div key={ph.id} className="relative overflow-hidden rounded-xl bg-black/5">
                        <img src={ph.url} alt="" className="h-28 w-full object-cover" />
                        {ph.is_primary && (
                          <span className="absolute left-1 top-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            Primary
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* AI Signals & Consent Metadata */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
                <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">Liveness</div>
                <div className="mt-1"><Badge tone={signalTone(detail.liveness_status)}>{detail.liveness_status || 'pending'}</Badge></div>
              </div>
              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
                <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">Face Match</div>
                <div className="mt-1"><Badge tone={signalTone(detail.face_match_status)}>{detail.face_match_status || 'pending'}</Badge></div>
              </div>
              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
                <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">Anti-Spoof</div>
                <div className="mt-1"><Badge tone={signalTone(detail.anti_spoof_status)}>{detail.anti_spoof_status || 'pending'}</Badge></div>
              </div>
              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
                <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">Set Primary</div>
                <div className="mt-1"><Badge tone={detail.set_as_primary_consent ? 'purple' : 'neutral'}>{detail.set_as_primary_consent ? 'Consented' : 'Keep Old'}</Badge></div>
              </div>
            </div>

            {/* Immutable Audit Events Timeline */}
            {(detail.events ?? []).length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-bold text-[var(--text-primary)]">Verification Audit Timeline</h3>
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3">
                  {(detail.events ?? []).map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {ev.event_type}
                      </span>
                      <span className="whitespace-nowrap text-[var(--text-muted)]">
                        {formatDateTime(ev.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {can('verification:review') && (
              <div className="space-y-3 border-t border-[var(--border-default)] pt-4">
                <Field label="Decision">
                  <Select {...form.register('decision')}>
                    <option value="approve">Approve (grants verified badge)</option>
                    <option value="manual_review">Keep in Manual Review</option>
                    <option value="request_resubmission">Request Resubmission</option>
                    <option value="reject">Reject</option>
                    <option value="revoke">Revoke Verified Badge</option>
                  </Select>
                </Field>
                <Field
                  label="Reviewer Notes"
                  required
                  error={form.formState.errors.notes?.message}
                  hint="Logged immutably in verification_events & admin_audit_logs."
                >
                  <Textarea
                    placeholder="e.g. Live selfie clearly matches profile photos."
                    {...form.register('notes')}
                  />
                </Field>
              </div>
            )}
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}
