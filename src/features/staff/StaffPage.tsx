import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, RefreshCw, UserCog } from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { DataTable } from '@/components/tables/DataTable';
import { RoleBadge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, PageHeader } from '@/components/ui/States';
import { ROLE_LABELS } from '@/constants/permissions';
import { assignStaffSchema } from '@/schemas/adminSchemas';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AdminRoleCode, AdminStaffItem } from '@/types/api';
import { formatDateTime, truncateId } from '@/utils/format';

type AssignValues = z.infer<typeof assignStaffSchema>;

export function StaffPage() {
  const { admin } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [assignOpen, setAssignOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStaffItem | null>(null);
  const [editRole, setEditRole] = useState<AdminRoleCode>('moderator');
  const [editActive, setEditActive] = useState(true);

  const staffQuery = useQuery({
    queryKey: ['staff'],
    queryFn: ({ signal }) => adminApi.listStaff(signal).then((r) => r.data),
  });

  const assignForm = useForm<AssignValues>({
    resolver: zodResolver(assignStaffSchema),
    defaultValues: { user_id: '', role_code: 'moderator' },
  });

  const assignMutation = useMutation({
    mutationFn: (values: AssignValues) => adminApi.assignStaff(values),
    onSuccess: async () => {
      toast.success('Staff member assigned', 'Role provisioned in public.admin_users.');
      setAssignOpen(false);
      assignForm.reset();
      await queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
    onError: (err) => toast.error('Assignment failed', normalizeErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      adminApi.updateStaff(editing!.user_id, {
        role_code: editRole,
        is_active: editActive,
      }),
    onSuccess: async () => {
      toast.success('Staff access updated', 'Change recorded in immutable audit logs.');
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
    onError: (err) => toast.error('Update failed', normalizeErrorMessage(err)),
  });

  const columns = useMemo<ColumnDef<AdminStaffItem, unknown>[]>(
    () => [
      {
        accessorKey: 'email',
        header: 'Staff Member',
        cell: ({ row }) => (
          <div>
            <p className="text-xs font-medium text-[var(--text-primary)]">
              {row.original.display_name || row.original.email || row.original.phone || truncateId(row.original.user_id, 12)}
            </p>
            <p className="font-mono text-[11px] text-[var(--text-muted)]">{row.original.user_id}</p>
          </div>
        ),
      },
      {
        accessorKey: 'role_code',
        header: 'Role',
        cell: ({ row }) => <RoleBadge role={row.original.role_code} />,
      },
      {
        accessorKey: 'is_active',
        header: 'Access',
        cell: ({ row }) => <StatusBadge status={row.original.is_active ? 'active' : 'disabled'} />,
      },
      {
        accessorKey: 'created_at',
        header: 'Added',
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
          const isSelf = row.original.user_id === admin?.user_id;
          return (
            <div className="text-right">
              <Button
                variant="outline"
                size="xs"
                disabled={isSelf}
                title={isSelf ? 'Self-modification is prevented for security' : undefined}
                leftIcon={<UserCog className="h-3 w-3" />}
                onClick={() => {
                  setEditing(row.original);
                  setEditRole(row.original.role_code);
                  setEditActive(row.original.is_active);
                }}
              >
                {isSelf ? 'You' : 'Manage'}
              </Button>
            </div>
          );
        },
      },
    ],
    [admin?.user_id],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Management"
        description="Provision administrator roles and control access status. Restricted strictly to super_admin."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              loading={staffQuery.isFetching}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void staffQuery.refetch()}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setAssignOpen(true)}
            >
              Assign staff role
            </Button>
          </>
        }
      />

      {staffQuery.isError ? (
        <ErrorState message={normalizeErrorMessage(staffQuery.error)} onRetry={() => void staffQuery.refetch()} />
      ) : (
        <DataTable
          data={staffQuery.data ?? []}
          columns={columns}
          loading={staffQuery.isLoading}
          emptyTitle="No staff members returned"
        />
      )}

      {/* Assign modal */}
      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Admin Role"
        description="Grant an existing Supabase Auth user access to the PURPLE Super Admin panel."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={assignMutation.isPending}
              onClick={assignForm.handleSubmit((v) => assignMutation.mutate(v))}
            >
              Assign role
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field
            label="Supabase Auth User UUID"
            required
            error={assignForm.formState.errors.user_id?.message}
          >
            <Input
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className="font-mono text-xs"
              {...assignForm.register('user_id')}
            />
          </Field>
          <Field label="Role" required>
            <Select {...assignForm.register('role_code')}>
              {(Object.keys(ROLE_LABELS) as AdminRoleCode[]).map((code) => (
                <option key={code} value={code}>
                  {ROLE_LABELS[code]} ({code})
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Modal>

      {/* Edit modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Manage Staff Access"
        description={editing?.email || editing?.user_id}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={updateMutation.isPending}
              onClick={() => updateMutation.mutate()}
            >
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Assigned Role">
            <Select value={editRole} onChange={(e) => setEditRole(e.target.value as AdminRoleCode)}>
              {(Object.keys(ROLE_LABELS) as AdminRoleCode[]).map((code) => (
                <option key={code} value={code}>
                  {ROLE_LABELS[code]} ({code})
                </option>
              ))}
            </Select>
          </Field>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-default)] p-3 text-xs">
            <input
              type="checkbox"
              checked={editActive}
              onChange={(e) => setEditActive(e.target.checked)}
              className="accent-[var(--purple-primary)]"
            />
            <span>Active administrator access (uncheck to immediately revoke access)</span>
          </label>
        </div>
      </Modal>
    </div>
  );
}
