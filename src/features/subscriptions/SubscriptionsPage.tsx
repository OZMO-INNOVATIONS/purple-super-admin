import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { subscriptionOverrideSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AdminSubscriptionItem } from '@/types/api';
import { formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 25;
type OverrideValues = z.infer<typeof subscriptionOverrideSchema>;

export function SubscriptionsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [target, setTarget] = useState<AdminSubscriptionItem | null>(null);

  const query = useQuery({
    queryKey: ['subscriptions', { status, offset }],
    queryFn: ({ signal }) =>
      adminApi.listSubscriptions({ status: status || undefined, limit: PAGE_SIZE, offset }, signal),
  });

  const form = useForm<OverrideValues>({
    resolver: zodResolver(subscriptionOverrideSchema),
    defaultValues: { status: 'active', current_period_end: '', reason: '' },
  });

  const overrideMutation = useMutation({
    mutationFn: (values: OverrideValues) =>
      adminApi.overrideSubscription(target!.id, {
        status: values.status,
        current_period_end: values.current_period_end
          ? new Date(values.current_period_end).toISOString()
          : undefined,
        reason: values.reason,
      }),
    onSuccess: async () => {
      toast.success('Subscription overridden', 'Change recorded in immutable audit logs.');
      setTarget(null);
      form.reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['subscriptions'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics', 'summary'] }),
      ]);
    },
    onError: (err) => toast.error('Override failed', normalizeErrorMessage(err)),
  });

  const columns = useMemo<ColumnDef<AdminSubscriptionItem, unknown>[]>(
    () => [
      {
        accessorKey: 'user_id',
        header: 'User',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link
              to={`/super-admin/users/${row.original.user_id}`}
              className="font-mono text-xs text-[var(--purple-primary)] hover:underline"
            >
              {truncateId(row.original.user_id, 12)}
            </Link>
            <CopyIdButton value={row.original.user_id} />
          </div>
        ),
      },
      {
        accessorKey: 'plan_name',
        header: 'Plan',
        cell: ({ row }) => (
          <span className="text-xs font-medium text-[var(--text-primary)]">
            {row.original.plan_name || row.original.plan_code || truncateId(row.original.plan_id, 8)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'current_period_end',
        header: 'Period Ends',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-[var(--text-secondary)]">
            {formatDateTime(row.original.current_period_end)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) =>
          can('subscriptions:manage') ? (
            <div className="text-right">
              <Button
                variant="outline"
                size="xs"
                leftIcon={<SlidersHorizontal className="h-3 w-3" />}
                onClick={() => {
                  setTarget(row.original);
                  form.reset({
                    status: 'active',
                    current_period_end: '',
                    reason: '',
                  });
                }}
              >
                Override
              </Button>
            </div>
          ) : null,
      },
    ],
    [can, form],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Subscriptions"
        description="Track active, cancelled, and expired subscriptions with audited manual override controls."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={query.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void query.refetch()}
          >
            Refresh
          </Button>
        }
      />

      <div className="surface-card flex flex-wrap gap-1.5 p-3.5">
        {(['', 'active', 'cancelled', 'expired', 'revoked'] as const).map((st) => (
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
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {st || 'All'}
          </button>
        ))}
      </div>

      {query.isError ? (
        <ErrorState
          message={normalizeErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <DataTable
          data={query.data?.data ?? []}
          columns={columns}
          loading={query.isLoading}
          emptyTitle="No subscriptions found"
          pagination={{ offset, limit: PAGE_SIZE, total: query.data?.meta?.total, onOffsetChange: setOffset }}
        />
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title="Override Subscription"
        description={target ? `Subscription ${target.id}` : ''}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={overrideMutation.isPending}
              onClick={form.handleSubmit((v) => overrideMutation.mutate(v))}
            >
              Apply override
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Target Status" required>
            <Select {...form.register('status')}>
              <option value="active">Active (extend / reinstate)</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>
              <option value="revoked">Revoked</option>
            </Select>
          </Field>
          <Field
            label="New Period End (optional)"
            hint="Leave blank to keep the existing period end date."
          >
            <Input type="datetime-local" {...form.register('current_period_end')} />
          </Field>
          <Field label="Reason" required error={form.formState.errors.reason?.message}>
            <Textarea placeholder="e.g. Support goodwill extension" {...form.register('reason')} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
