import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, RefreshCw, Shield } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { RoleBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/States';
import { ROLE_DESCRIPTIONS } from '@/constants/permissions';

export function ProfilePage() {
  const { admin, user, roleCode, permissions, signOut, refreshAdminProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [refreshing, setRefreshing] = useState(false);
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAdminProfile();
      toast.success('Profile synced', 'Verified role and permissions against GET /admin/me.');
    } catch (err) {
      toast.error('Sync failed', err instanceof Error ? err.message : 'Unable to refresh profile');
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogoutAll = async () => {
    await signOut('global');
    setLogoutAllOpen(false);
    toast.info('All sessions revoked');
    navigate('/super-admin/login', { replace: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Profile & Security"
        description="Inspect your active administrator identity, assigned RBAC permissions, and session controls."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void handleRefresh()}
          >
            Re-verify session
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="surface-card p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Administrator Identity</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[var(--text-muted)]">Email</dt>
              <dd className="mt-1 font-medium text-[var(--text-primary)]">{user?.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Auth User ID</dt>
              <dd className="mt-1 break-all font-mono text-[var(--text-primary)]">{admin?.user_id || user?.id || '—'}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Assigned Role</dt>
              <dd className="mt-1.5">{roleCode ? <RoleBadge role={roleCode} /> : '—'}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Role Scope</dt>
              <dd className="mt-1 text-[var(--text-secondary)]">
                {roleCode ? ROLE_DESCRIPTIONS[roleCode] : '—'}
              </dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-[var(--border-default)] pt-4">
            <h3 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">
              Effective Permissions ({permissions.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {permissions.map((perm) => (
                <code
                  key={perm}
                  className="rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-primary)]"
                >
                  {perm}
                </code>
              ))}
            </div>
          </div>
        </section>

        <section className="surface-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[var(--purple-primary)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Session Controls</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              Sign out of this browser or revoke every active administrator session across all
              devices immediately via Supabase Auth.
            </p>
          </div>
          <div className="mt-6 space-y-2">
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={async () => {
                await signOut('local');
                navigate('/super-admin/login', { replace: true });
              }}
            >
              Sign out this device
            </Button>
            <Button
              variant="danger"
              size="sm"
              className="w-full"
              onClick={() => setLogoutAllOpen(true)}
            >
              Revoke all sessions
            </Button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={logoutAllOpen}
        onClose={() => setLogoutAllOpen(false)}
        onConfirm={() => void handleLogoutAll()}
        title="Sign out from all devices?"
        description="This revokes your Supabase refresh tokens across all browsers and devices immediately."
        confirmLabel="Revoke all sessions"
      />
    </div>
  );
}
