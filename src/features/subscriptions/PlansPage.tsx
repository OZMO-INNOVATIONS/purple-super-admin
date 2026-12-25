import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, RefreshCw, Sliders } from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/States';
import { planEntitlementsSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { SubscriptionPlanItem } from '@/types/api';
import { formatCurrencyMinor } from '@/utils/format';

type EntitlementValues = z.infer<typeof planEntitlementsSchema>;

export function PlansPage() {
  const { isSuperAdmin } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editing, setEditing] = useState<SubscriptionPlanItem | null>(null);

  const query = useQuery({
    queryKey: ['plans'],
    queryFn: ({ signal }) => adminApi.listPlans(signal).then((r) => r.data),
  });

  const form = useForm<EntitlementValues>({
    resolver: zodResolver(planEntitlementsSchema),
    defaultValues: {
      daily_matching_actions_limit: 20,
      daily_super_likes_limit: 0,
      pass_counts_toward_quota: false,
      daily_message_recipients_limit: 3,
      daily_text_messages_per_recipient: 3,
      can_send_media_messages: true,
      can_initiate_audio_call: false,
      can_initiate_video_call: false,
    },
  });

  const saveMutation = useMutation({
    mutationFn: (values: EntitlementValues) => adminApi.updatePlanEntitlements(editing!.id, values),
    onSuccess: async () => {
      toast.success('Plan entitlements saved', 'Quotas take effect immediately via backend enforcement.');
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ['plans'] });
    },
    onError: (err) => toast.error('Save failed', normalizeErrorMessage(err)),
  });

  const openEditor = (plan: SubscriptionPlanItem) => {
    const ent = plan.entitlements;
    form.reset({
      daily_matching_actions_limit: ent?.daily_matching_actions_limit ?? 20,
      daily_super_likes_limit: ent?.daily_super_likes_limit ?? 0,
      pass_counts_toward_quota: Boolean(ent?.pass_counts_toward_quota),
      daily_message_recipients_limit: ent?.daily_message_recipients_limit ?? 3,
      daily_text_messages_per_recipient: ent?.daily_text_messages_per_recipient ?? 3,
      can_send_media_messages: Boolean(ent?.can_send_media_messages),
      can_initiate_audio_call: Boolean(ent?.can_initiate_audio_call),
      can_initiate_video_call: Boolean(ent?.can_initiate_video_call),
    });
    setEditing(plan);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Plans & Entitlement Limits"
        description="Configure matching quotas, messaging limits, media permissions, and calling entitlements per plan."
        badge={
          !isSuperAdmin ? (
            <Badge tone="warning">
              <Lock className="h-3 w-3" /> Super Admin to edit
            </Badge>
          ) : undefined
        }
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

      {query.isError ? (
        <ErrorState message={normalizeErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          ))}
        </div>
      ) : !query.data || query.data.length === 0 ? (
        <div className="surface-card">
          <EmptyState title="No subscription plans returned" description="Create plans in the backend database to configure entitlements." />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {query.data.map((plan) => {
            const ent = plan.entitlements;
            return (
              <div key={plan.id} className="surface-card flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">{plan.name}</h2>
                    <p className="font-mono text-[11px] text-[var(--text-muted)]">{plan.code || plan.id}</p>
                  </div>
                  <StatusBadge status={plan.is_active === false ? 'disabled' : 'active'} />
                </div>

                <p className="tabular-nums mt-3 text-xl font-semibold text-[var(--text-primary)]">
                  {plan.price_minor !== undefined
                    ? formatCurrencyMinor(plan.price_minor, plan.currency || 'INR')
                    : '—'}
                  {plan.billing_interval && (
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      {' '}
                      / {plan.billing_interval}
                    </span>
                  )}
                </p>

                <dl className="mt-4 flex-1 space-y-2 border-t border-[var(--border-default)] pt-4 text-xs">
                  <Row label="Daily matching actions" value={ent?.daily_matching_actions_limit ?? '—'} />
                  <Row label="Daily super likes" value={ent?.daily_super_likes_limit ?? '—'} />
                  <Row label="Pass counts toward quota" value={ent?.pass_counts_toward_quota ? 'Yes' : 'No'} />
                  <Row label="Daily msg recipients" value={ent?.daily_message_recipients_limit ?? '—'} />
                  <Row label="Text msgs / recipient" value={ent?.daily_text_messages_per_recipient ?? '—'} />
                  <Row label="Media messages" value={ent?.can_send_media_messages ? 'Allowed' : 'Blocked'} />
                  <Row label="Audio calls" value={ent?.can_initiate_audio_call ? 'Allowed' : 'Blocked'} />
                  <Row label="Video calls" value={ent?.can_initiate_video_call ? 'Allowed' : 'Blocked'} />
                </dl>

                {isSuperAdmin && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-5 w-full"
                    leftIcon={<Sliders className="h-3.5 w-3.5" />}
                    onClick={() => openEditor(plan)}
                  >
                    Edit entitlements
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Entitlements — ${editing?.name ?? ''}`}
        description="Applied via PUT /admin/plans/:id/entitlements (super_admin only)."
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveMutation.isPending}
              onClick={form.handleSubmit((v) => saveMutation.mutate(v))}
            >
              Save entitlements
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Daily matching actions limit"
            error={form.formState.errors.daily_matching_actions_limit?.message}
          >
            <Input type="number" {...form.register('daily_matching_actions_limit')} />
          </Field>
          <Field
            label="Daily super likes limit"
            error={form.formState.errors.daily_super_likes_limit?.message}
          >
            <Input type="number" {...form.register('daily_super_likes_limit')} />
          </Field>
          <Field
            label="Daily message recipients limit"
            error={form.formState.errors.daily_message_recipients_limit?.message}
          >
            <Input type="number" {...form.register('daily_message_recipients_limit')} />
          </Field>
          <Field
            label="Text messages per recipient"
            error={form.formState.errors.daily_text_messages_per_recipient?.message}
          >
            <Input type="number" {...form.register('daily_text_messages_per_recipient')} />
          </Field>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-default)] p-3 text-xs">
            <input type="checkbox" {...form.register('pass_counts_toward_quota')} className="accent-[var(--purple-primary)]" />
            <span>Pass counts toward daily quota</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-default)] p-3 text-xs">
            <input type="checkbox" {...form.register('can_send_media_messages')} className="accent-[var(--purple-primary)]" />
            <span>Allow media messages</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-default)] p-3 text-xs">
            <input type="checkbox" {...form.register('can_initiate_audio_call')} className="accent-[var(--purple-primary)]" />
            <span>Allow audio calling (LiveKit)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-default)] p-3 text-xs">
            <input type="checkbox" {...form.register('can_initiate_video_call')} className="accent-[var(--purple-primary)]" />
            <span>Allow video calling (LiveKit)</span>
          </label>
        </div>
      </Modal>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-[var(--text-secondary)]">{label}</dt>
      <dd className="tabular-nums font-medium text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}
