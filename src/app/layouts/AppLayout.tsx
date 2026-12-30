import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronDown,
  Compass,
  CreditCard,
  Flag,
  HardDrive,
  HelpCircle,
  Info,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Scale,
  ScrollText,
  Search,
  Settings,
  Shield,
  Sliders,
  Sun,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useTheme } from '@/app/providers/ThemeProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { PurpleLogo } from '@/components/common/PurpleLogo';
import { RoleBadge } from '@/components/ui/Badge';
import { adminApi } from '@/services/api/adminApi';
import { cn } from '@/utils/cn';

const TOP_TABS = [
  { label: 'Overview', path: '/super-admin/dashboard', match: ['/super-admin/dashboard', '/super-admin/analytics'] },
  { label: 'Activity', path: '/super-admin/audit-logs', match: ['/super-admin/audit-logs', '/super-admin/moderation', '/super-admin/storage'] },
  { label: 'Manage', path: '/super-admin/users', match: ['/super-admin/users', '/super-admin/map', '/super-admin/explore', '/super-admin/verification', '/super-admin/staff', '/super-admin/roles'] },
  { label: 'Program', path: '/super-admin/plans', match: ['/super-admin/plans', '/super-admin/subscriptions', '/super-admin/payments'] },
  { label: 'Account', path: '/super-admin/profile', match: ['/super-admin/profile', '/super-admin/security-settings', '/super-admin/settings'] },
  { label: 'Reports', path: '/super-admin/reports', match: ['/super-admin/reports', '/super-admin/appeals'] },
];

export function AppLayout() {
  const { admin, user, can, isSuperAdmin, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Sliding pill refs for smooth animated top tabs
  const topTabContainerRef = useRef<HTMLDivElement>(null);
  const topTabRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [topPill, setTopPill] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });

  // Sliding circle ref for smooth animated left vertical rail
  const railNavRef = useRef<HTMLDivElement>(null);
  const railItemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [railIndicator, setRailIndicator] = useState<{ top: number; visible: boolean }>({
    top: 0,
    visible: false,
  });

  const canReadAnalytics = can('analytics:read');
  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: ({ signal }) => adminApi.analyticsSummary(signal).then((r) => r.data),
    enabled: canReadAnalytics,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const badgeCounts = useMemo(
    () => ({
      open_reports: summaryQuery.data?.open_reports ?? 0,
      pending_appeals: summaryQuery.data?.pending_appeals ?? 0,
      pending_verifications: summaryQuery.data?.pending_verifications ?? 0,
    }),
    [summaryQuery.data],
  );

  const totalPendingAlerts =
    badgeCounts.open_reports + badgeCounts.pending_appeals + badgeCounts.pending_verifications;

  useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  const railItems = useMemo(
    () =>
      [
        { label: 'Overview', path: '/super-admin/dashboard', icon: LayoutGrid, show: can('analytics:read') },
        { label: 'Users', path: '/super-admin/users', icon: Users, show: can('users:read') },
        { label: 'Explore', path: '/super-admin/explore', icon: Compass, show: can('users:read') },
        { label: 'Map', path: '/super-admin/map', icon: MapPin, show: can('users:read') },
        { label: 'Verification', path: '/super-admin/verification', icon: UserCheck, show: can('verification:read') },
        { label: 'Reports', path: '/super-admin/reports', icon: Flag, show: can('reports:read') },
        { label: 'Appeals', path: '/super-admin/appeals', icon: Scale, show: can('reports:read') },
        { label: 'Payments', path: '/super-admin/payments', icon: CreditCard, show: can('payments:read') },
        { label: 'Plans & Limits', path: '/super-admin/plans', icon: Sliders, show: can(['settings:write', 'payments:read']) },
        { label: 'Audit Logs', path: '/super-admin/audit-logs', icon: ScrollText, show: can('analytics:read') },
        { label: 'Storage', path: '/super-admin/storage', icon: HardDrive, show: can(['analytics:read', 'verification:read', 'reports:read']) },
        { label: 'Staff & RBAC', path: '/super-admin/staff', icon: Shield, show: isSuperAdmin },
        { label: 'Settings', path: '/super-admin/settings', icon: Settings, show: can('settings:write') },
      ].filter((i) => i.show),
    [can, isSuperAdmin],
  );

  const activeTopIndex = useMemo(
    () => TOP_TABS.findIndex((tab) => tab.match.some((m) => location.pathname.startsWith(m))),
    [location.pathname],
  );

  const activeRailIndex = useMemo(
    () => railItems.findIndex((item) => location.pathname.startsWith(item.path)),
    [railItems, location.pathname],
  );

  useLayoutEffect(() => {
    const updateIndicators = () => {
      const topEl = activeTopIndex >= 0 ? topTabRefs.current[activeTopIndex] : null;
      if (topEl && topTabContainerRef.current) {
        setTopPill({
          left: topEl.offsetLeft,
          width: topEl.offsetWidth,
          visible: true,
        });
      } else {
        setTopPill((p) => ({ ...p, visible: false }));
      }

      const railEl = activeRailIndex >= 0 ? railItemRefs.current[activeRailIndex] : null;
      if (railEl && railNavRef.current) {
        setRailIndicator({
          top: railEl.offsetTop,
          visible: true,
        });
      } else {
        setRailIndicator((p) => ({ ...p, visible: false }));
      }
    };

    updateIndicators();
    window.addEventListener('resize', updateIndicators);
    return () => window.removeEventListener('resize', updateIndicators);
  }, [activeTopIndex, activeRailIndex, railItems.length]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearchOpen(false);
    if (can('users:read')) {
      navigate(`/super-admin/users?search=${encodeURIComponent(trimmed)}`);
      setSearchQuery('');
    }
  };

  const handleSignOut = async () => {
    await signOut('local');
    toast.info('Signed out');
    navigate('/super-admin/login', { replace: true });
  };

  const adminName = useMemo(() => {
    const email = user?.email ?? '';
    if (!email) return 'Admin';
    const local = email.split('@')[0];
    return local
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }, [user?.email]);

  const adminInitials = adminName.slice(0, 2).toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Floating Navigation Bar */}
      <header className="sticky top-0 z-30 w-full px-4 pt-4 lg:px-7">
        <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between gap-4">
          {/* Top Left: Brand Logo */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <Link to="/super-admin/dashboard" className="shrink-0">
              <PurpleLogo />
            </Link>
          </div>

          {/* Center Floating Pill Navigation Tabs with Animated Sliding Active Pill */}
          <nav
            aria-label="Primary sections"
            className="hidden rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-xs)] xl:block"
          >
            <div ref={topTabContainerRef} className="relative flex items-center gap-1">
              {/* Sliding active pill */}
              <span
                aria-hidden="true"
                style={{
                  transform: `translateX(${topPill.left}px)`,
                  width: `${topPill.width}px`,
                }}
                className={cn(
                  'pointer-events-none absolute bottom-0 left-0 top-0 rounded-full bg-[#0D0D10] shadow-[0_4px_14px_rgba(13,13,16,0.22)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-white dark:shadow-[0_4px_14px_rgba(255,255,255,0.16)]',
                  topPill.visible ? 'opacity-100' : 'opacity-0',
                )}
              />
              {TOP_TABS.map((tab, idx) => {
                const isActive = idx === activeTopIndex;
                return (
                  <Link
                    key={tab.label}
                    ref={(el) => {
                      topTabRefs.current[idx] = el;
                    }}
                    to={tab.path}
                    className={cn(
                      'relative z-10 rounded-full px-5 py-2 text-[13px] font-medium transition-colors duration-200 active:scale-[0.97]',
                      isActive
                        ? 'text-white dark:text-[#0D0D10]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* Top Right Utilities */}
          <div className="flex items-center gap-2.5">
            {can('users:read') && (
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:border-[var(--border-strong)] active:scale-95"
                aria-label="Search users"
              >
                <Search className="h-4 w-4" />
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileMenuOpen(false);
                }}
                className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:border-[var(--border-strong)] active:scale-95"
                aria-label="Open pending queues"
              >
                <Bell className="h-4 w-4" />
                {totalPendingAlerts > 0 && (
                  <span className="purple-dot-glow absolute right-2.5 top-2.5 h-2 w-2 rounded-full" />
                )}
              </button>

              {notifOpen && (
                <div className="page-enter absolute right-0 top-12 z-40 w-72 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-md)]">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Pending Queues
                    </span>
                    <span className="tabular-nums rounded-full bg-[var(--purple-light)] px-2 py-0.5 text-[10px] font-semibold text-[var(--purple-primary)]">
                      {totalPendingAlerts} open
                    </span>
                  </div>
                  <div className="space-y-1">
                    <Link
                      to="/super-admin/reports"
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs transition hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="text-[var(--text-secondary)]">Open Reports</span>
                      <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                        {badgeCounts.open_reports}
                      </span>
                    </Link>
                    <Link
                      to="/super-admin/verification"
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs transition hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="text-[var(--text-secondary)]">Pending Verifications</span>
                      <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                        {badgeCounts.pending_verifications}
                      </span>
                    </Link>
                    <Link
                      to="/super-admin/appeals"
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs transition hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="text-[var(--text-secondary)]">Pending Appeals</span>
                      <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                        {badgeCounts.pending_appeals}
                      </span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/super-admin/system-health"
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:border-[var(--border-strong)] active:scale-95 sm:flex"
              aria-label="System health and info"
            >
              <Info className="h-4 w-4" />
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex h-11 cursor-pointer items-center gap-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] pl-1.5 pr-3.5 shadow-[var(--shadow-xs)] transition hover:border-[var(--border-strong)] active:scale-[0.98]"
              >
                <span className="bento-purple-gradient flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white">
                  {adminInitials}
                </span>
                <div className="hidden text-left leading-tight md:block">
                  <p className="max-w-[120px] truncate text-xs font-semibold text-[var(--text-primary)]">
                    {adminName}
                  </p>
                  <p className="max-w-[140px] truncate text-[10px] text-[var(--text-secondary)]">
                    {user?.email ?? 'Administrator'}
                  </p>
                </div>
                <ChevronDown
                  className={cn(
                    'hidden h-3.5 w-3.5 text-[var(--text-muted)] transition-transform duration-200 md:block',
                    profileMenuOpen && 'rotate-180',
                  )}
                />
              </button>

              {profileMenuOpen && (
                <div className="page-enter absolute right-0 top-13 z-40 w-60 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-md)]">
                  <div className="border-b border-[var(--border-default)] px-3 py-2.5">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {user?.email ?? 'Administrator'}
                    </p>
                    {admin?.role_code && (
                      <div className="mt-1.5">
                        <RoleBadge role={admin.role_code} />
                      </div>
                    )}
                  </div>
                  <div className="py-1">
                    <Link
                      to="/super-admin/profile"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    >
                      <User className="h-3.5 w-3.5" />
                      Admin Profile
                    </Link>
                    <Link
                      to="/super-admin/security"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      Security Center
                    </Link>
                  </div>
                  <div className="border-t border-[var(--border-default)] pt-1">
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--status-danger)] transition hover:bg-[var(--status-danger-bg)]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {searchOpen && (
          <div className="page-enter mx-auto mt-2 max-w-[520px]">
            <form
              onSubmit={handleGlobalSearch}
              className="flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2 shadow-[var(--shadow-md)]"
            >
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search user email or phone…"
                className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Main Content Row with Floating Slim Vertical Sidebar */}
      <div className="mx-auto flex w-full max-w-[1520px] flex-1 gap-5 px-4 pb-8 pt-5 lg:px-7">
        {/* Slim Floating Left Vertical Pill Sidebar — z-40 keeps hover tooltips above main content cards */}
        <aside className="sticky top-24 z-40 hidden h-[calc(100vh-7.5rem)] shrink-0 flex-col items-center justify-between lg:flex">
          {/* Animated Theme Toggle Pill */}
          <div
            className="relative flex flex-col items-center gap-1 rounded-full border border-[var(--border-default)] p-1.5"
            style={{ backgroundColor: 'var(--bg-surface)', boxShadow: 'var(--shadow-xs)' }}
          >
            <span
              aria-hidden="true"
              style={{
                backgroundColor: theme === 'dark' ? '#FFFFFF' : '#0D0D10',
                transform: theme === 'dark' ? 'translateY(36px)' : 'translateY(0px)',
              }}
              className="pointer-events-none absolute left-1.5 top-1.5 h-8 w-8 rounded-full shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
            <button
              type="button"
              onClick={() => setTheme('light')}
              style={{
                color: theme === 'light' ? '#FFFFFF' : 'var(--text-secondary)',
              }}
              className="relative z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 hover:opacity-90"
              aria-label="Light theme"
              title="Light theme"
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              style={{
                color: theme === 'dark' ? '#0D0D10' : 'var(--text-secondary)',
              }}
              className="relative z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 hover:opacity-90"
              aria-label="Dark theme"
              title="Dark theme"
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Middle Navigation Icons Pill with Sliding Active Circle */}
          <nav
            aria-label="Sidebar navigation"
            className="rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-sm)]"
          >
            <div ref={railNavRef} className="relative flex flex-col items-center gap-1.5">
              {/* Sliding Matte Black circle indicator */}
              <span
                aria-hidden="true"
                style={{
                  transform: `translateY(${railIndicator.top}px)`,
                }}
                className={cn(
                  'pointer-events-none absolute left-0 top-0 h-10 w-10 rounded-full bg-[#0D0D10] shadow-[0_4px_14px_rgba(13,13,16,0.24)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-white dark:shadow-[0_4px_14px_rgba(255,255,255,0.18)]',
                  railIndicator.visible ? 'opacity-100 scale-100' : 'opacity-0 scale-90',
                )}
              />
              {railItems.map((item, idx) => {
                const Icon = item.icon;
                const isActive = idx === activeRailIndex;
                return (
                  <NavLink
                    key={item.path}
                    ref={(el) => {
                      railItemRefs.current[idx] = el;
                    }}
                    to={item.path}
                    aria-label={item.label}
                    className={cn(
                      'group relative z-10 flex h-10 w-10 items-center justify-center rounded-full transition-all duration-200 active:scale-95',
                      isActive
                        ? 'text-white dark:text-[#0D0D10]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-110" />
                    {/* High-contrast floating hover tooltip rendered cleanly above all cards */}
                    <span
                      style={{
                        backgroundColor: theme === 'dark' ? '#FAFAFC' : '#0D0D10',
                        color: theme === 'dark' ? '#0D0D10' : '#FFFFFF',
                        boxShadow: 'var(--shadow-md)',
                      }}
                      className="pointer-events-none absolute left-14 z-[100] -translate-x-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold opacity-0 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                    >
                      {item.label}
                    </span>
                  </NavLink>
                );
              })}
            </div>
          </nav>

          {/* Bottom Help & Logout Pill */}
          <div className="flex flex-col items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-xs)]">
            <Link
              to="/super-admin/system-health"
              title="System Health & API Status"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-95"
            >
              <HelpCircle className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Sign out"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] active:scale-95"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-black/45 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
            <aside className="page-enter relative z-10 flex h-full w-64 flex-col border-r border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-md)]">
              <div className="mb-6 flex items-center justify-between">
                <PurpleLogo />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto">
                {railItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-all duration-200',
                          isActive
                            ? 'bg-[#0D0D10] text-white dark:bg-white dark:text-[#0D0D10]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]',
                        )
                      }
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Workspace with smooth fade+slide transition on every tab switch */}
        <main className="min-w-0 flex-1">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
