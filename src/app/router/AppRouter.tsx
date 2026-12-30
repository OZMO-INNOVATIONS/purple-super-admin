import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/app/layouts/AppLayout';
import { LoginPage } from '@/features/auth/LoginPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { UsersPage } from '@/features/users/UsersPage';
import { UserDetailPage } from '@/features/users/UserDetailPage';
import { VerificationPage } from '@/features/verification/VerificationPage';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { ModerationPage } from '@/features/moderation/ModerationPage';
import { AppealsPage } from '@/features/appeals/AppealsPage';
import { PaymentsPage } from '@/features/payments/PaymentsPage';
import { SubscriptionsPage } from '@/features/subscriptions/SubscriptionsPage';
import { PlansPage } from '@/features/subscriptions/PlansPage';
import { StaffPage } from '@/features/staff/StaffPage';
import { RolesPage } from '@/features/permissions/RolesPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { StorageMonitoringPage } from '@/features/storage/StorageMonitoringPage';
import { MapManagementPage } from '@/features/map/MapManagementPage';
import { ExploreManagementPage } from '@/features/explore/ExploreManagementPage';
import { AuditLogsPage } from '@/features/audit-logs/AuditLogsPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import {
  AnalyticsPage,
  DiscoveryPage,
  MatchingPage,
  MessagingPage,
  NotificationsPage,
  SecurityPage,
  SystemHealthPage,
} from '@/features/modules/ConnectedModulePages';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="/super-admin/login" element={<LoginPage />} />

        <Route
          path="/super-admin"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route
            path="dashboard"
            element={
              <ProtectedRoute permission="analytics:read">
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="users"
            element={
              <ProtectedRoute permission="users:read">
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="users/:id"
            element={
              <ProtectedRoute permission="users:read">
                <UserDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="verification"
            element={
              <ProtectedRoute permission="verification:read">
                <VerificationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports"
            element={
              <ProtectedRoute permission="reports:read">
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="moderation"
            element={
              <ProtectedRoute permission="reports:read">
                <ModerationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="appeals"
            element={
              <ProtectedRoute permission="reports:read">
                <AppealsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="matching"
            element={
              <ProtectedRoute permission={['analytics:read', 'settings:write']}>
                <MatchingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="discovery"
            element={
              <ProtectedRoute permission="settings:write">
                <DiscoveryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="map"
            element={
              <ProtectedRoute permission={['analytics:read', 'users:read']}>
                <MapManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="explore"
            element={
              <ProtectedRoute permission={['analytics:read', 'users:read']}>
                <ExploreManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="messaging"
            element={
              <ProtectedRoute permission="settings:write">
                <MessagingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="payments"
            element={
              <ProtectedRoute permission="payments:read">
                <PaymentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="payments/:id"
            element={
              <ProtectedRoute permission="payments:read">
                <PaymentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="subscriptions"
            element={
              <ProtectedRoute permission="payments:read">
                <SubscriptionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="plans"
            element={
              <ProtectedRoute permission={['settings:write', 'payments:read']}>
                <PlansPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="notifications"
            element={
              <ProtectedRoute permission="settings:write">
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="analytics"
            element={
              <ProtectedRoute permission="analytics:read">
                <AnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="staff"
            element={
              <ProtectedRoute superAdminOnly>
                <StaffPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="roles"
            element={
              <ProtectedRoute superAdminOnly>
                <RolesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings"
            element={
              <ProtectedRoute permission="settings:write">
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="system-health"
            element={
              <ProtectedRoute permission="analytics:read">
                <SystemHealthPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="storage"
            element={
              <ProtectedRoute superAdminOnly>
                <StorageMonitoringPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="security"
            element={
              <ProtectedRoute permission="analytics:read">
                <SecurityPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="audit-logs"
            element={
              <ProtectedRoute permission="analytics:read">
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="security-settings" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/super-admin/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
