import type { AdminRoleCode } from '@/types/api';

export type Permission =
  | '*'
  | 'analytics:read'
  | 'users:read'
  | 'users:ban'
  | 'users:unban'
  | 'reports:read'
  | 'reports:review'
  | 'verification:read'
  | 'verification:review'
  | 'payments:read'
  | 'subscriptions:manage'
  | 'settings:write'
  | 'staff:manage';

export const ROLE_LABELS: Record<AdminRoleCode, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  moderator: 'Moderator',
  verification_reviewer: 'Verification Reviewer',
  support_staff: 'Customer Support',
};

export const ROLE_DESCRIPTIONS: Record<AdminRoleCode, string> = {
  super_admin: 'Full wildcard access including RBAC staff management and plan entitlement limits.',
  admin: 'Users, bans/unbans, reports, appeals, verifications, payments, refunds, subscriptions, settings, feature flags, audit logs, analytics.',
  moderator: 'View users, ban/suspend/restrict, review reports, view appeals and moderation history.',
  verification_reviewer: 'View and review Live Photo verification submissions using short-lived signed media URLs.',
  support_staff: 'Read-only access to users, reports, payments, refunds, and subscriptions.',
};

export const ROLE_COLORS: Record<AdminRoleCode, string> = {
  super_admin: 'bg-[#F2EDFF] text-[#45249B] border-[#DDD2FF] dark:bg-[#251C3D] dark:text-[#C5B0FF] dark:border-[#3D2E66]',
  admin: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE] dark:bg-[#1A1D36] dark:text-[#A5B4FC] dark:border-[#2E3461]',
  moderator: 'bg-[#FDF5E6] text-[#9A650B] border-[#F5DFB0] dark:bg-[#2C2212] dark:text-[#F5C563] dark:border-[#4A381B]',
  verification_reviewer: 'bg-[#EBF8F3] text-[#0E7450] border-[#BBE7D7] dark:bg-[#112A22] dark:text-[#4AD6A5] dark:border-[#1D4A3B]',
  support_staff: 'bg-[#F2F2F6] text-[#4A4A55] border-[#DCDCE4] dark:bg-[#1D1D25] dark:text-[#B8B8C7] dark:border-[#30303D]',
};

export function hasPermission(
  userPermissions: readonly string[] | undefined,
  required?: Permission | readonly Permission[],
): boolean {
  if (!required) return true;
  if (!userPermissions || userPermissions.length === 0) return false;
  if (userPermissions.includes('*')) return true;

  if (Array.isArray(required)) {
    return required.some((perm) => userPermissions.includes(perm));
  }
  return userPermissions.includes(required as string);
}

export function isSuperAdmin(roleCode: AdminRoleCode | undefined): boolean {
  return roleCode === 'super_admin';
}
