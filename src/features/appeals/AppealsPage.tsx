import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Check, RefreshCw, X } from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { Field, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { appealReviewSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AdminAppealItem, AppealStatus } from '@/types/api';
import { formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 25;
type AppealValues = z.infer<typeof appealReviewSchema>;

export function AppealsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<AppealStatus | ''>('pending');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<AdminAppealItem | null>(null);

  const listQuery = useQuery({
    queryKey: ['appeals', { status, offset }],
    queryFn: ({ signal }) =>
      adminApi.listAppeals({ status: status || undefined, limit: PAGE_SIZE, offset }, signal),
  });

  const form = useForm<AppealValues>({
    resolver: zodResolver(appealReviewSchema),
    defaultValues: { decision: 'approved', resolution_notes: '' },
  });

  const reviewMutation = useMutation({
    mutationFn: (values: AppealValues) => adminApi.reviewAppeal(selected!.id, values),
    onSuccess: async (_res, values) => {
      toast.success(
        `Appeal ${values.decision}`,
        values.decision === 'approved'
          ? 'User account automatically unbanned and visibility restored.'
          : 'Appeal rejection logged.',
      );
      setSelected(null);
      form.reset({ decision: 'approved', resolution_notes: '' });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['appeals'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics', 'summary'] }),
        queryClient.invalidateQueries({ queryKey: ['users'] }),
      ]);
    },
    onError: (err) => toast.error('Appeal review failed', normalizeErrorMessage(err)),
  });

  const columns = useMemo<ColumnDef<AdminAppealItem, unknown>[]>(
    () => [
      {
        accessorKey: 'user_id',
        header: 'User',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link
              to={`/super-admin/users/${row.original.user_id}`}
              onClick={(e) => e.stopPropagation()}
              className="font-mono text-xs text-[var(--purple-primary)] hover:underline"
            >
              {truncateId(row.original.user_id, 12)}
            </Link>
            <CopyIdButton value={row.original.user_id} />
          </div>
        ),
      },
      {
        accessorKey: 'reason',
        header: 'Appeal Statement',
        cell: ({ row }) => (
          <p className="max-w-md truncate text-xs text-[var(--text-primary)]">
            {row.original.reason || row.original.message || '—'}
          </p>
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
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              variant="ghost"
              size="xs"
              onClick={(e) => {
                e.stopPropagation();
                setSelected(row.original);
              }}
            >
              {can('users:unban') ? 'Review' : 'View'}
            </Button>
          </div>
        ),
      },
    ],
    [can],
  );

  const items = listQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Appeals"
        description="Review ban reinstatement requests. Approving an appeal automatically unbans the user and restores profile visibility."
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

      <div className="surface-card flex flex-wrap gap-1.5 p-3.5">
        {(['pending', 'under_review', 'approved', 'rejected', ''] as const).map((st) => (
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

      {listQuery.isError ? (
        <ErrorState
          title="Unable to load appeals"
          message={normalizeErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : (
        <DataTable
          data={items}
          columns={columns}
          loading={listQuery.isLoading}
          onRowClick={setSelected}
          emptyTitle="No appeals found"
          emptyDescription="Pending and resolved ban appeals will appear here."
          pagination={{ offset, limit: PAGE_SIZE, total: listQuery.data?.meta?.total, onOffsetChange: setOffset }}
        />
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Review Ban Appeal"
        description={selected ? `User ${selected.user_id}` : ''}
        footer={
          can('users:unban') && selected ? (
            <>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<X className="h-3.5 w-3.5" />}
                loading={reviewMutation.isPending && form.getValues('decision') === 'rejected'}
                onClick={() => {
                  form.setValue('decision', 'rejected');
                  void form.handleSubmit((v) => reviewMutation.mutate(v))();
                }}
              >
                Reject appeal
              </Button>
              <Button
                variant="success"
                size="sm"
                leftIcon={<Check className="h-3.5 w-3.5" />}
                loading={reviewMutation.isPending && form.getValues('decision') === 'approved'}
                onClick={() => {
                  form.setValue('decision', 'approved');
                  void form.handleSubmit((v) => reviewMutation.mutate(v))();
                }}
              >
                Approve & unban
              </Button>
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 text-xs">
              <p className="font-medium text-[var(--text-muted)]">User Statement</p>
              <p className="mt-1 whitespace-pre-wrap text-[var(--text-primary)]">
                {selected.reason || selected.message || 'No statement provided.'}
              </p>
            </div>
            {can('users:unban') && (
              <Field
                label="Resolution Notes"
                required
                error={form.formState.errors.resolution_notes?.message}
              >
                <Textarea
                  placeholder="Document why this appeal is approved or rejected…"
                  {...form.register('resolution_notes')}
                />
              </Field>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
