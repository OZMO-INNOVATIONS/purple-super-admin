import type { ComponentType } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Compass,
  CreditCard,
  FileSearch,
  Flag,
  HardDrive,
  HeartHandshake,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Scale,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import type { Permission } from './permissions';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: ComponentType<{ className?: string }>;
  permission?: Permission | readonly Permission[];
  superAdminOnly?: boolean;
  badgeKey?: 'open_reports' | 'pending_appeals' | 'pending_verifications';
  status?: 'live' | 'partial' | 'planned';
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const SIDEBAR_NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        path: '/super-admin/dashboard',
        icon: LayoutDashboard,
        permission: 'analytics:read',
        status: 'live',
      },
      {
        id: 'analytics',
        label: 'Analytics',
        path: '/super-admin/analytics',
        icon: BarChart3,
        permission: 'analytics:read',
        status: 'live',
      },
    ],
  },
  {
    id: 'trust-safety',
    label: 'Trust & Safety',
    items: [
      {
        id: 'users',
        label: 'Users',
        path: '/super-admin/users',
        icon: Users,
        permission: 'users:read',
        status: 'live',
      },
      {
        id: 'verification',
        label: 'Verification',
        path: '/super-admin/verification',
        icon: UserCheck,
        permission: 'verification:read',
        badgeKey: 'pending_verifications',
        status: 'live',
      },
      {
        id: 'reports',
        label: 'Reports',
        path: '/super-admin/reports',
        icon: Flag,
        permission: 'reports:read',
        badgeKey: 'open_reports',
        status: 'live',
      },
      {
        id: 'moderation',
        label: 'Moderation Log',
        path: '/super-admin/moderation',
        icon: ShieldAlert,
        permission: 'reports:read',
        status: 'live',
      },
      {
        id: 'appeals',
        label: 'Appeals',
        path: '/super-admin/appeals',
        icon: Scale,
        permission: 'reports:read',
        badgeKey: 'pending_appeals',
        status: 'live',
      },
    ],
  },
  {
    id: 'product',
    label: 'Core Product',
    items: [
      {
        id: 'matching',
        label: 'Matching',
        path: '/super-admin/matching',
        icon: HeartHandshake,
        permission: ['analytics:read', 'settings:write'],
        status: 'live',
      },
      {
        id: 'discovery',
        label: 'Discovery',
        path: '/super-admin/discovery',
        icon: Compass,
        permission: 'settings:write',
        status: 'live',
      },
      {
        id: 'map-management',
        label: 'Map Management',
        path: '/super-admin/map',
        icon: MapPin,
        permission: ['analytics:read', 'users:read'],
        status: 'live',
      },
      {
        id: 'messaging',
        label: 'Messaging',
        path: '/super-admin/messaging',
        icon: MessageSquare,
        permission: 'settings:write',
        status: 'live',
      },
    ],
  },
  {
    id: 'billing',
    label: 'Monetization',
    items: [
      {
        id: 'payments',
        label: 'Payments',
        path: '/super-admin/payments',
        icon: CreditCard,
        permission: 'payments:read',
        status: 'live',
      },
      {
        id: 'subscriptions',
        label: 'Subscriptions',
        path: '/super-admin/subscriptions',
        icon: Sparkles,
        permission: 'payments:read',
        status: 'live',
      },
      {
        id: 'plans',
        label: 'Plans & Limits',
        path: '/super-admin/plans',
        icon: Sliders,
        permission: ['settings:write', 'payments:read'],
        status: 'live',
      },
    ],
  },
  {
    id: 'governance',
    label: 'Governance',
    items: [
      {
        id: 'staff',
        label: 'Staff',
        path: '/super-admin/staff',
        icon: UserCog,
        superAdminOnly: true,
        status: 'live',
      },
      {
        id: 'roles',
        label: 'Roles & RBAC',
        path: '/super-admin/roles',
        icon: ShieldCheck,
        superAdminOnly: true,
        status: 'live',
      },
      {
        id: 'notifications',
        label: 'Notifications',
        path: '/super-admin/notifications',
        icon: Bell,
        permission: 'settings:write',
        status: 'live',
      },
      {
        id: 'settings',
        label: 'Platform Settings',
        path: '/super-admin/settings',
        icon: Settings,
        permission: 'settings:write',
        status: 'live',
      },
      {
        id: 'system-health',
        label: 'System Health',
        path: '/super-admin/system-health',
        icon: Activity,
        permission: 'analytics:read',
        status: 'live',
      },
      {
        id: 'storage',
        label: 'Storage Monitor',
        path: '/super-admin/storage',
        icon: HardDrive,
        superAdminOnly: true,
        status: 'live',
      },
      {
        id: 'security',
        label: 'Security',
        path: '/super-admin/security',
        icon: Shield,
        permission: 'analytics:read',
        status: 'live',
      },
      {
        id: 'audit-logs',
        label: 'Audit Logs',
        path: '/super-admin/audit-logs',
        icon: ScrollText,
        permission: 'analytics:read',
        status: 'live',
      },
      {
        id: 'profile',
        label: 'Admin Profile',
        path: '/super-admin/profile',
        icon: FileSearch,
        status: 'live',
      },
    ],
  },
];
