import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { banReasonSchema, userStatusSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AccountStatus } from '@/types/api';
import { formatDateTime } from '@/utils/format';

type StatusFormValues = z.infer<typeof userStatusSchema>;
type ReasonFormValues = z.infer<typeof banReasonSchema>;

export function UserDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [banModalOpen, setBanModalOpen] = useState(false);
  const [unbanModalOpen, setUnbanModalOpen] = useState(false);

  const userQuery = useQuery({
    queryKey: ['users', 'detail', id],
    refetchInterval: 10_000,
    queryFn: ({ signal }) => adminApi.getUser(id, signal).then((r) => r.data),
    enabled: Boolean(id),
  });

  const statusForm = useForm<StatusFormValues>({
    resolver: zodResolver(userStatusSchema),
    defaultValues: { account_status: 'suspended', reason: '', suspended_until: '' },
  });

  const banForm = useForm<ReasonFormValues>({
    resolver: zodResolver(banReasonSchema),
    defaultValues: { reason: '' },
  });

  const unbanForm = useForm<ReasonFormValues>({
    resolver: zodResolver(banReasonSchema),
    defaultValues: { reason: '' },
  });

  const invalidateUser = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['users', 'detail', id] }),
      queryClient.invalidateQueries({ queryKey: ['users'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics', 'summary'] }),
      queryClient.invalidateQueries({ queryKey: ['moderation-actions'] }),
    ]);
  };

  const updateStatusMutation = useMutation({
    mutationFn: (values: StatusFormValues) =>
      adminApi.updateUserStatus(id, {
        account_status: values.account_status,
        reason: values.reason,
        suspended_until: values.suspended_until ? new Date(values.suspended_until).toISOString() : undefined,
      }),
    onSuccess: async () => {
      toast.success('Account status updated', 'Change recorded in immutable audit logs.');
      setStatusModalOpen(false);
      statusForm.reset();
      await invalidateUser();
    },
    onError: (err) => toast.error('Status update failed', normalizeErrorMessage(err)),
  });

  const banMutation = useMutation({
    mutationFn: (values: ReasonFormValues) => adminApi.banUser(id, { reason: values.reason }),
    onSuccess: async () => {
      toast.success('User banned', 'Profile hidden and active sessions revoked.');
      setBanModalOpen(false);
      banForm.reset();
      await invalidateUser();
    },
    onError: (err) => toast.error('Ban failed', normalizeErrorMessage(err)),
  });

  const unbanMutation = useMutation({
    mutationFn: (values: ReasonFormValues) => adminApi.unbanUser(id, { reason: values.reason }),
    onSuccess: async () => {
      toast.success('User unbanned', 'Profile visibility restored.');
      setUnbanModalOpen(false);
      unbanForm.reset();
      await invalidateUser();
    },
    onError: (err) => toast.error('Unban failed', normalizeErrorMessage(err)),
  });

  const removePhotoMutation = useMutation({
    mutationFn: ({ photoId, reason }: { photoId: string; reason: string }) =>
      adminApi.removeUserPhoto(id, photoId, reason),
    onSuccess: async () => {
      toast.success('Photo removed', 'All 3 image variants deleted and action logged.');
      await invalidateUser();
    },
    onError: (err) => toast.error('Photo removal failed', normalizeErrorMessage(err)),
  });

  const moderatePhotoMutation = useMutation({
    mutationFn: ({
      photoId,
      status,
      reason,
    }: {
      photoId: string;
      status: 'approved' | 'flagged';
      reason: string;
    }) => adminApi.moderatePhoto(photoId, { moderation_status: status, reason }),
    onSuccess: async () => {
      toast.success('Photo moderation updated', 'Status saved to audit ledger.');
      await invalidateUser();
    },
    onError: (err) => toast.error('Moderation update failed', normalizeErrorMessage(err)),
  });

  if (userQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-subtle)] lg:col-span-2" />
          <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
        </div>
      </div>
    );
  }

  if (userQuery.isError || !userQuery.data) {
    return (
      <ErrorState
        title="Unable to load user profile"
        message={normalizeErrorMessage(userQuery.error, 'User not found')}
        onRetry={() => void userQuery.refetch()}
      />
    );
  }

  const detail = userQuery.data;
  const baseUser = (detail.user ?? detail.account ?? detail) as Record<string, unknown>;
  const profile = (detail.profile ?? null) as Record<string, unknown> | null;
  const preferences = (detail.preferences ?? null) as Record<string, unknown> | null;
  const accountStatus = String(baseUser.account_status ?? 'unknown') as AccountStatus;
  const rawEmail = String(baseUser.email ?? '');
  const cleanDisplayEmail = rawEmail.toLowerCase().endsWith('@phone.purple.internal') ? '' : rawEmail;
  const displayName = String(
    profile?.full_name ??
      profile?.display_name ??
      baseUser.full_name ??
      baseUser.display_name ??
      cleanDisplayEmail ??
      baseUser.phone_e164 ??
      id,
  );
  const displayPhone = baseUser.phone ?? baseUser.phone_e164;
  const rawGender = String(profile?.gender ?? baseUser.gender ?? '').toLowerCase();
  const genderLabel =
    rawGender === 'man'
      ? 'Boy / Man'
      : rawGender === 'woman'
        ? 'Girl / Woman'
        : rawGender === 'non_binary'
          ? 'Non-binary'
          : rawGender === 'other'
            ? 'Other'
            : '';
  const validReportCount =
    typeof detail.valid_report_count === 'number'
      ? detail.valid_report_count
      : typeof detail.valid_reports_count === 'number'
        ? detail.valid_reports_count
        : 0;
  const photos = Array.isArray(detail.photos) ? detail.photos : [];
  const subscriptions = Array.isArray(detail.subscriptions) ? detail.subscriptions : [];
  const modActions = Array.isArray(detail.moderation_actions)
    ? detail.moderation_actions
    : Array.isArray(detail.moderation_history)
      ? detail.moderation_history
      : [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/super-admin/users"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Users
        </Link>

        <PageHeader
          title={displayName}
          description={`User ID: ${id}`}
          badge={
            <div className="flex items-center gap-1.5">
              <StatusBadge status={accountStatus} />
              <CopyIdButton value={id} />
            </div>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {can('users:ban') && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                  onClick={() => setStatusModalOpen(true)}
                >
                  Change status
                </Button>
              )}
              {can('users:ban') && accountStatus !== 'banned' && (
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Ban className="h-3.5 w-3.5" />}
                  onClick={() => setBanModalOpen(true)}
                >
                  Ban user
                </Button>
              )}
              {can('users:unban') && accountStatus === 'banned' && (
                <Button
                  variant="success"
                  size="sm"
                  leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                  onClick={() => setUnbanModalOpen(true)}
                >
                  Unban user
                </Button>
              )}
            </div>
          }
        />
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="surface-card p-4">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Valid Reports</span>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--text-primary)]">
            {validReportCount} <span className="text-xs font-normal text-[var(--text-muted)]">/ 3 auto-ban</span>
          </p>
        </div>
        <div className="surface-card p-4">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Subscriptions</span>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--text-primary)]">
            {subscriptions.length}
          </p>
        </div>
        <div className="surface-card p-4">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Moderation Events</span>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--text-primary)]">
            {modActions.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Account & Profile */}
        <div className="space-y-5 lg:col-span-2">
          <section className="surface-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <UserIcon className="h-4 w-4 text-[var(--purple-primary)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Account & Profile</h2>
              {Boolean(baseUser.is_verified || profile?.is_verified) && (
                <Badge tone="purple">
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </Badge>
              )}
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
              <DetailRow label="Full Name" value={profile?.full_name ?? baseUser.full_name} />
              <DetailRow label="Gender" value={genderLabel || profile?.gender || baseUser.gender} />
              <DetailRow label="Email" value={cleanDisplayEmail} />
              <DetailRow label="Phone" value={displayPhone} />
              <DetailRow label="Age / DOB" value={[profile?.age ? `${profile.age} yrs` : null, profile?.date_of_birth].filter(Boolean).join(' · ')} />
              <DetailRow
                label="Live Location"
                value={
                  [detail.location?.city ?? profile?.city, detail.location?.state ?? profile?.state]
                    .filter(Boolean)
                    .join(', ') || 'Not captured yet'
                }
              />
              <DetailRow
                label="Location Status"
                value={
                  detail.location
                    ? `${detail.location.location_visibility ? 'Visible' : 'Hidden'}${
                        detail.location.accuracy_meters != null
                          ? ` · ±${Math.round(detail.location.accuracy_meters)}m`
                          : ''
                      }${
                        detail.location.location_updated_at
                          ? ` · ${formatDateTime(detail.location.location_updated_at)}`
                          : ''
                      }`
                    : 'No GPS reading yet'
                }
              />
              {detail.location?.approx_area && (
                <DetailRow
                  label="Approx. Area (~1km)"
                  value={detail.location.approx_area}
                />
              )}
              <DetailRow label="Status" value={accountStatus} />
              <DetailRow label="Joined" value={formatDateTime(baseUser.created_at as string)} />
              <DetailRow label="Bio" value={profile?.bio} span2 />
            </dl>
          </section>

          {/* Photos */}
          <section className="surface-card p-5">
            <h2 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">
              Profile Photos ({photos.length})
            </h2>
            {photos.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No photos attached to this account.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {photos.map((photo, idx) => {
                  const previewSrc = photo.medium_url || photo.signed_url || photo.thumbnail_url || photo.url;
                  const fullSrc = photo.large_url || previewSrc;
                  const modStatus = photo.moderation_status ?? 'approved';
                  const kb = photo.file_size_bytes ? `${Math.round(photo.file_size_bytes / 1024)} KB` : null;
                  return (
                    <div
                      key={photo.id ?? idx}
                      className="overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]"
                    >
                      <a
                        href={fullSrc || undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="block"
                      >
                        {previewSrc && modStatus !== 'removed' ? (
                          <img
                            src={previewSrc}
                            alt={`User photo ${idx + 1}`}
                            className="aspect-[3/4] w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex aspect-[3/4] items-center justify-center p-2 text-center text-[11px] text-[var(--text-muted)]">
                            {modStatus === 'removed' ? 'Removed by moderation' : 'Private media path'}
                          </div>
                        )}
                      </a>
                      <div className="space-y-2 border-t border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            tone={
                              modStatus === 'approved'
                                ? 'success'
                                : modStatus === 'flagged'
                                  ? 'warning'
                                  : 'danger'
                            }
                          >
                            {modStatus}
                          </Badge>
                          <span className="text-[var(--text-muted)]">
                            {[photo.mime_type?.replace('image/', '').toUpperCase(), kb].filter(Boolean).join(' · ') || '—'}
                          </span>
                        </div>
                        {can('reports:review') && photo.id && modStatus !== 'removed' && (
                          <div className="flex gap-1.5">
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() =>
                                moderatePhotoMutation.mutate({
                                  photoId: photo.id!,
                                  status: modStatus === 'flagged' ? 'approved' : 'flagged',
                                  reason:
                                    modStatus === 'flagged'
                                      ? 'Approved after admin review'
                                      : 'Flagged for moderation review',
                                })
                              }
                            >
                              {modStatus === 'flagged' ? 'Approve' : 'Flag'}
                            </Button>
                            <Button
                              variant="danger"
                              size="xs"
                              onClick={() =>
                                removePhotoMutation.mutate({
                                  photoId: photo.id!,
                                  reason: 'Policy-violating photo removed by admin',
                                })
                              }
                            >
                              Remove
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Preferences */}
          {preferences && Object.keys(preferences).length > 0 && (
            <section className="surface-card p-5">
              <h2 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
                Discovery Preferences
              </h2>
              <pre className="max-h-56 overflow-auto rounded-lg bg-[var(--bg-canvas)] p-3 font-mono text-[11px] text-[var(--text-secondary)]">
                {JSON.stringify(preferences, null, 2)}
              </pre>
            </section>
          )}
        </div>

        {/* Right Column: Subscriptions & Moderation History */}
        <div className="space-y-5">
          <section className="surface-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--purple-primary)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Subscriptions</h2>
            </div>
            {subscriptions.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">Free tier — no active subscription.</p>
            ) : (
              <ul className="space-y-2.5">
                {subscriptions.map((sub) => (
                  <li
                    key={sub.id}
                    className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text-primary)]">
                        {sub.plan_name || sub.plan_code || 'Subscription'}
                      </span>
                      <StatusBadge status={sub.status} />
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Ends {formatDateTime(sub.current_period_end)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="surface-card p-5">
            <h2 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
              Moderation History
            </h2>
            {modActions.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No moderation actions recorded.</p>
            ) : (
              <ul className="space-y-3">
                {modActions.map((act) => (
                  <li
                    key={act.id}
                    className="border-l-2 border-[var(--border-strong)] pl-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium capitalize text-[var(--text-primary)]">
                        {String(act.action).replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {formatDateTime(act.created_at)}
                      </span>
                    </div>
                    {act.reason && (
                      <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{act.reason}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Status Modal */}
      <Modal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title="Change Account Status"
        description="Banned or suspended accounts are hidden immediately and have all active sessions revoked."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setStatusModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={updateStatusMutation.isPending}
              onClick={statusForm.handleSubmit((v) => updateStatusMutation.mutate(v))}
            >
              Apply status
            </Button>
          </>
        }
      >
        <form className="space-y-4">
          <Field label="Target Status" required>
            <Select {...statusForm.register('account_status')}>
              <option value="active">Active</option>
              <option value="restricted">Restricted</option>
              <option value="suspended">Suspended</option>
              <option value="banned">Banned</option>
            </Select>
          </Field>
          {statusForm.watch('account_status') === 'suspended' && (
            <Field label="Suspended Until (optional)" hint="Leave empty for indefinite suspension.">
              <Input type="datetime-local" {...statusForm.register('suspended_until')} />
            </Field>
          )}
          <Field
            label="Reason"
            required
            error={statusForm.formState.errors.reason?.message}
            hint="Stored permanently in moderation_actions and admin_audit_logs."
          >
            <Textarea placeholder="Describe why this action is being taken…" {...statusForm.register('reason')} />
          </Field>
        </form>
      </Modal>

      {/* Ban Modal */}
      <Modal
        open={banModalOpen}
        onClose={() => setBanModalOpen(false)}
        title="Ban User Account"
        description="Immediately hides the profile, disables matching/messaging, and revokes all active sessions."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setBanModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={banMutation.isPending}
              onClick={banForm.handleSubmit((v) => banMutation.mutate(v))}
            >
              Confirm ban
            </Button>
          </>
        }
      >
        <Field label="Ban Reason" required error={banForm.formState.errors.reason?.message}>
          <Textarea placeholder="e.g. Confirmed scam profile or severe harassment" {...banForm.register('reason')} />
        </Field>
      </Modal>

      {/* Unban Modal */}
      <Modal
        open={unbanModalOpen}
        onClose={() => setUnbanModalOpen(false)}
        title="Unban User Account"
        description="Restores account access and profile visibility."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setUnbanModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="success"
              size="sm"
              loading={unbanMutation.isPending}
              onClick={unbanForm.handleSubmit((v) => unbanMutation.mutate(v))}
            >
              Confirm unban
            </Button>
          </>
        }
      >
        <Field label="Unban Reason" required error={unbanForm.formState.errors.reason?.message}>
          <Textarea placeholder="e.g. Appeal verified and approved" {...unbanForm.register('reason')} />
        </Field>
      </Modal>
    </div>
  );
}

function DetailRow({ label, value, span2 = false }: { label: string; value: unknown; span2?: boolean }) {
  const display =
    value === null || value === undefined || value === ''
      ? '—'
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);

  return (
    <div className={span2 ? 'sm:col-span-2' : undefined}>
      <dt className="text-[11px] font-medium text-[var(--text-muted)]">{label}</dt>
      <dd className="mt-0.5 break-words text-xs text-[var(--text-primary)]">{display}</dd>
    </div>
  );
}
