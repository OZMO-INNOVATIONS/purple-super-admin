import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { RefreshCw, RotateCcw } from 'lucide-react';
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
import { refundSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AdminPaymentItem, AdminRefundItem } from '@/types/api';
import { formatCurrencyMinor, formatDateTime, truncateId } from '@/utils/format';

const PAGE_SIZE = 25;
type RefundValues = z.infer<typeof refundSchema>;

export function PaymentsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'payments' | 'refunds'>('payments');
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [refundTarget, setRefundTarget] = useState<AdminPaymentItem | null>(null);

  const paymentsQuery = useQuery({
    queryKey: ['payments', { status, offset }],
    queryFn: ({ signal }) =>
      adminApi.listPayments({ status: status || undefined, limit: PAGE_SIZE, offset }, signal),
    enabled: tab === 'payments',
  });

  const refundsQuery = useQuery({
    queryKey: ['refunds', { offset }],
    queryFn: ({ signal }) => adminApi.listRefunds({ limit: PAGE_SIZE, offset }, signal),
    enabled: tab === 'refunds',
  });

  const refundForm = useForm<RefundValues>({
    resolver: zodResolver(refundSchema),
    defaultValues: { amount_major: 0, reason: '' },
  });

  const refundMutation = useMutation({
    mutationFn: (values: RefundValues) =>
      adminApi.refundPayment(refundTarget!.id, {
        amount_minor: Math.round(values.amount_major * 100),
        reason: values.reason,
      }),
    onSuccess: async () => {
      toast.success('Refund issued', 'Razorpay refund recorded and payment status updated.');
      setRefundTarget(null);
      refundForm.reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payments'] }),
        queryClient.invalidateQueries({ queryKey: ['refunds'] }),
      ]);
    },
    onError: (err) => toast.error('Refund failed', normalizeErrorMessage(err)),
  });

  const openRefundModal = (payment: AdminPaymentItem) => {
    setRefundTarget(payment);
    const remainingMinor = Math.max(0, payment.amount_minor - (payment.refunded_amount_minor ?? 0));
    refundForm.reset({
      amount_major: remainingMinor / 100,
      reason: '',
    });
  };

  const paymentColumns = useMemo<ColumnDef<AdminPaymentItem, unknown>[]>(
    () => [
      {
        accessorKey: 'id',
        header: 'Payment',
        cell: ({ row }) => (
          <div>
            <p className="font-mono text-xs font-medium text-[var(--text-primary)]">
              {truncateId(row.original.id, 10)}
            </p>
            <p className="font-mono text-[11px] text-[var(--text-muted)]">
              {row.original.provider_payment_id || row.original.provider || 'razorpay'}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'user_id',
        header: 'User',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link
              to={`/super-admin/users/${row.original.user_id}`}
              className="font-mono text-xs text-[var(--purple-primary)] hover:underline"
            >
              {truncateId(row.original.user_id, 10)}
            </Link>
            <CopyIdButton value={row.original.user_id} />
          </div>
        ),
      },
      {
        accessorKey: 'amount_minor',
        header: 'Amount',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium text-[var(--text-primary)]">
            {formatCurrencyMinor(row.original.amount_minor, row.original.currency || 'INR')}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'created_at',
        header: 'Created',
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
        cell: ({ row }) => {
          const canRefund =
            can('subscriptions:manage') &&
            ['captured', 'succeeded', 'paid', 'partially_refunded'].includes(
              (row.original.status ?? '').toLowerCase(),
            );
          return canRefund ? (
            <div className="text-right">
              <Button
                variant="outline"
                size="xs"
                leftIcon={<RotateCcw className="h-3 w-3" />}
                onClick={() => openRefundModal(row.original)}
              >
                Refund
              </Button>
            </div>
          ) : null;
        },
      },
    ],
    [can],
  );

  const refundColumns = useMemo<ColumnDef<AdminRefundItem, unknown>[]>(
    () => [
      {
        accessorKey: 'id',
        header: 'Refund ID',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[var(--text-primary)]">
            {truncateId(row.original.id, 12)}
          </span>
        ),
      },
      {
        accessorKey: 'payment_id',
        header: 'Payment',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {truncateId(row.original.payment_id, 12)}
          </span>
        ),
      },
      {
        accessorKey: 'amount_minor',
        header: 'Amount',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium text-[var(--text-primary)]">
            {formatCurrencyMinor(row.original.amount_minor, row.original.currency || 'INR')}
          </span>
        ),
      },
      {
        accessorKey: 'reason',
        header: 'Reason',
        cell: ({ row }) => (
          <span className="text-xs text-[var(--text-secondary)]">{row.original.reason || '—'}</span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status || 'processed'} />,
      },
      {
        accessorKey: 'created_at',
        header: 'Issued',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-[var(--text-secondary)]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments & Refunds"
        description="Razorpay transaction ledger and audited full/partial refund processing."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={tab === 'payments' ? paymentsQuery.isFetching : refundsQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() =>
              void (tab === 'payments' ? paymentsQuery.refetch() : refundsQuery.refetch())
            }
          >
            Refresh
          </Button>
        }
      />

      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTab('payments');
              setOffset(0);
            }}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === 'payments'
                ? 'bg-[var(--purple-light)] text-[var(--purple-dark)] dark:text-[#D1C0FF]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Payments
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('refunds');
              setOffset(0);
            }}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === 'refunds'
                ? 'bg-[var(--purple-light)] text-[var(--purple-dark)] dark:text-[#D1C0FF]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Refunds
          </button>
        </div>

        {tab === 'payments' && (
          <div className="w-44">
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">All statuses</option>
              <option value="captured">Captured</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="partially_refunded">Partially refunded</option>
              <option value="refunded">Refunded</option>
            </Select>
          </div>
        )}
      </div>

      {tab === 'payments' ? (
        paymentsQuery.isError ? (
          <ErrorState
            message={normalizeErrorMessage(paymentsQuery.error)}
            onRetry={() => void paymentsQuery.refetch()}
          />
        ) : (
          <DataTable
            data={paymentsQuery.data?.data ?? []}
            columns={paymentColumns}
            loading={paymentsQuery.isLoading}
            emptyTitle="No payments found"
            pagination={{ offset, limit: PAGE_SIZE, total: paymentsQuery.data?.meta?.total, onOffsetChange: setOffset }}
          />
        )
      ) : refundsQuery.isError ? (
        <ErrorState
          message={normalizeErrorMessage(refundsQuery.error)}
          onRetry={() => void refundsQuery.refetch()}
        />
      ) : (
        <DataTable
          data={refundsQuery.data?.data ?? []}
          columns={refundColumns}
          loading={refundsQuery.isLoading}
          emptyTitle="No refunds issued"
          pagination={{ offset, limit: PAGE_SIZE, total: refundsQuery.data?.meta?.total, onOffsetChange: setOffset }}
        />
      )}

      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title="Issue Razorpay Refund"
        description={
          refundTarget
            ? `Original payment: ${formatCurrencyMinor(refundTarget.amount_minor, refundTarget.currency || 'INR')}`
            : ''
        }
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={refundMutation.isPending}
              onClick={refundForm.handleSubmit((v) => refundMutation.mutate(v))}
            >
              Issue refund
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field
            label={`Refund Amount (${refundTarget?.currency || 'INR'})`}
            required
            error={refundForm.formState.errors.amount_major?.message}
            hint="Converted to minor units (paise) automatically when calling Razorpay."
          >
            <Input type="number" step="0.01" {...refundForm.register('amount_major')} />
          </Field>
          <Field
            label="Refund Reason"
            required
            error={refundForm.formState.errors.reason?.message}
          >
            <Textarea
              placeholder="e.g. Customer requested cancellation"
              {...refundForm.register('reason')}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
