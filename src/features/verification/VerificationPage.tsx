import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Check, Lock, RefreshCw, RotateCcw, X } from 'lucide-react';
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
import { verificationReviewSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AdminVerificationItem, VerificationStatus } from '@/types/api';
import { formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 25;
type ReviewFormValues = z.infer<typeof verificationReviewSchema>;

export function VerificationPage() {
  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<VerificationStatus | ''>('pending');
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['verifications', { status, offset }],
    queryFn: ({ signal }) =>
      adminApi.listVerifications({ status: status || undefined, limit: PAGE_SIZE, offset }, signal),
  });

  const detailQuery = useQuery({
    queryKey: ['verifications', 'detail', selectedId],
    queryFn: ({ signal }) => adminApi.getVerification(selectedId!, signal).then((r) => r.data),
    enabled: Boolean(selectedId),
    staleTime: 0, // Always fetch fresh 180s signed URL
  });

  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(verificationReviewSchema),
    defaultValues: { decision: 'approve', notes: '' },
  });

  const reviewMutation = useMutation({
    mutationFn: (values: ReviewFormValues) =>
      adminApi.reviewVerification(selectedId!, { decision: values.decision, notes: values.notes }),
    onSuccess: async (_res, values) => {
      toast.success(`Verification ${values.decision.replace(/_/g, ' ')}`, 'User notified and decision logged.');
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
        accessorKey: 'id',
        header: 'Submission',
        cell: ({ row }) => (
          <div>
            <p className="font-mono text-xs font-medium text-[var(--text-primary)]">
              {truncateId(row.original.id, 10)}
            </p>
            <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <span>User {truncateId(row.original.user_id, 10)}</span>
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
        accessorKey: 'attempt_number',
        header: 'Attempt',
        cell: ({ row }) => (
          <span className="tabular-nums text-xs text-[var(--text-secondary)]">
            {row.original.attempt_number ?? 1}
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
              variant="ghost"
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

  const items = listQuery.data?.data ?? [];
  const detail = detailQuery.data;
  const mediaUrl = detail?.signed_media_url || detail?.media_url;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Live Photo Verification"
        description="Private Storage submissions viewed via short-lived 180-second signed URLs. Every access is audited."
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
          {(['pending', 'processing', 'verified', 'rejected', 'resubmission_required', ''] as const).map(
            (st) => (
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
            ),
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <Lock className="h-3 w-3 text-[var(--purple-primary)]" />
          180s signed URLs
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
          emptyDescription="No verification submissions match the selected status."
          pagination={{ offset, limit: PAGE_SIZE, total: listQuery.data?.meta?.total, onOffsetChange: setOffset }}
        />
      )}

      <DetailDrawer
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title="Verification Submission Review"
        subtitle={selectedId ?? ''}
        footer={
          can('verification:review') && detail ? (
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
                Request resubmission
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
                Approve & verify
              </Button>
            </>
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
            <div className="overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]">
              {mediaUrl ? (
                <img
                  src={mediaUrl}
                  alt="Live verification capture"
                  className="max-h-[420px] w-full object-contain"
                />
              ) : (
                <div className="flex h-64 items-center justify-center text-xs text-[var(--text-muted)]">
                  Signed verification media URL unavailable.
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-4 py-3 text-xs">
              <div>
                <p className="text-[var(--text-muted)]">Submission Status</p>
                <div className="mt-1">
                  <StatusBadge status={detail.status} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-[var(--text-muted)]">User ID</p>
                <div className="mt-1 flex items-center justify-end gap-1 font-mono text-[var(--text-primary)]">
                  <span>{truncateId(detail.user_id, 14)}</span>
                  <CopyIdButton value={detail.user_id} />
                </div>
              </div>
            </div>

            {detail.profile_summary && (
              <div>
                <h3 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">Profile Summary</h3>
                <pre className="max-h-40 overflow-auto rounded-lg bg-[var(--bg-canvas)] p-3 font-mono text-[11px] text-[var(--text-secondary)]">
                  {JSON.stringify(detail.profile_summary, null, 2)}
                </pre>
              </div>
            )}

            {can('verification:review') && (
              <div className="space-y-3 border-t border-[var(--border-default)] pt-4">
                <Field label="Decision Preset">
                  <Select {...form.register('decision')}>
                    <option value="approve">Approve (grants verified badge)</option>
                    <option value="reject">Reject</option>
                    <option value="request_resubmission">Request resubmission</option>
                  </Select>
                </Field>
                <Field
                  label="Reviewer Notes"
                  required
                  error={form.formState.errors.notes?.message}
                  hint="Required before submitting approve, reject, or resubmission decision."
                >
                  <Textarea
                    placeholder="e.g. Live photo clearly matches profile photos."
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
