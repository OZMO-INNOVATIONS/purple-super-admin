import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Archive,
  ArrowUpRight,
  BarChart3,
  Compass,
  Edit3,
  ExternalLink,
  Flame,
  HeartHandshake,
  LayoutGrid,
  MoonStar,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '@/app/providers/ThemeProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type { AdminExploreCategoryItem, ExploreCategoryType } from '@/types/api';
import { formatDateTime } from '@/utils/format';

type TabKey = 'dashboard' | 'categories' | 'participants' | 'tonight' | 'analytics';

function formatSlot(slot?: string | null): string {
  switch (slot) {
    case 'available_now': return 'Available Now';
    case 'tonight': return 'Tonight';
    case 'late_night': return 'Late Night';
    case 'flexible': return 'Flexible';
    default: return slot || '—';
  }
}

const TYPE_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Types' },
  { id: 'relationship', label: 'Relationship' },
  { id: 'social', label: 'Social' },
  { id: 'tonight', label: 'Free Tonight' },
  { id: 'travel', label: 'Travel' },
  { id: 'verification', label: 'Verification' },
];

export function ExploreManagementPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const toast = useToast();
  const qc = useQueryClient();

  const [tab, setTab] = useState<TabKey>('dashboard');
  const [days, setDays] = useState<number>(14);
  const [catSearch, setCatSearch] = useState('');
  const [catTypeFilter, setCatTypeFilter] = useState('all');
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [partSearch, setPartSearch] = useState('');
  const [partStatus, setPartStatus] = useState('');

  // Create/Edit category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<AdminExploreCategoryItem | null>(null);
  const [catForm, setCatForm] = useState<{
    name: string;
    slug: string;
    description: string;
    category_type: ExploreCategoryType;
    cover_image: string;
    icon_url: string;
    accent_color: string;
    display_order: number;
    is_active: boolean;
    is_featured: boolean;
  }>({
    name: '',
    slug: '',
    description: '',
    category_type: 'social',
    cover_image: '',
    icon_url: '',
    accent_color: '#7C3AED',
    display_order: 10,
    is_active: true,
    is_featured: false,
  });

  const overviewQuery = useQuery({
    queryKey: ['admin-explore-overview', days],
    queryFn: ({ signal }) => adminApi.getExploreOverview(days, signal).then((r) => r.data),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin-explore-categories'],
    queryFn: ({ signal }) => adminApi.listExploreCategories(signal).then((r) => r.data),
  });

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    return categories.filter((c) => {
      if (catTypeFilter !== 'all' && c.category_type !== catTypeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }, [categories, catSearch, catTypeFilter]);

  const effectiveCatId = selectedCatId || categories[0]?.id || '';

  const participantsQuery = useQuery({
    queryKey: ['admin-explore-participants', effectiveCatId, partStatus, partSearch],
    queryFn: ({ signal }) =>
      adminApi.listExploreParticipants(
        effectiveCatId,
        { status: partStatus || undefined, search: partSearch || undefined, limit: 50, offset: 0 },
        signal,
      ),
    enabled: tab === 'participants' && Boolean(effectiveCatId),
  });

  const tonightQuery = useQuery({
    queryKey: ['admin-explore-tonight-live'],
    queryFn: ({ signal }) => adminApi.listExploreTonightLive(signal).then((r) => r.data),
    enabled: tab === 'tonight',
    refetchInterval: 15_000,
  });

  const invalidateExplore = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['admin-explore-overview'] }),
      qc.invalidateQueries({ queryKey: ['admin-explore-categories'] }),
      qc.invalidateQueries({ queryKey: ['admin-explore-participants'] }),
      qc.invalidateQueries({ queryKey: ['admin-explore-tonight-live'] }),
    ]);
  };

  const saveCategoryMutation = useMutation({
    mutationFn: () =>
      editingCat
        ? adminApi.updateExploreCategory(editingCat.id, {
            ...catForm,
            cover_image: catForm.cover_image || null,
            icon_url: catForm.icon_url || null,
          })
        : adminApi.createExploreCategory({
            ...catForm,
            cover_image: catForm.cover_image || null,
            icon_url: catForm.icon_url || null,
          }),
    onSuccess: async () => {
      toast.success(editingCat ? 'Category updated' : 'Category created');
      setCatModalOpen(false);
      setEditingCat(null);
      await invalidateExplore();
    },
    onError: (err) => toast.error('Save failed', normalizeErrorMessage(err)),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => adminApi.archiveExploreCategory(id),
    onSuccess: async () => {
      toast.success('Category archived safely');
      await invalidateExplore();
    },
    onError: (err) => toast.error('Archive failed', normalizeErrorMessage(err)),
  });

  const partStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'left' | 'suspended' }) =>
      adminApi.updateExploreParticipantStatus(id, { status }),
    onSuccess: async () => {
      toast.success('Participation updated');
      await invalidateExplore();
    },
    onError: (err) => toast.error('Update failed', normalizeErrorMessage(err)),
  });

  const openCreateModal = () => {
    setEditingCat(null);
    setCatForm({
      name: '',
      slug: '',
      description: '',
      category_type: 'social',
      cover_image: '',
      icon_url: '',
      accent_color: '#7C3AED',
      display_order: categories.length + 1,
      is_active: true,
      is_featured: false,
    });
    setCatModalOpen(true);
  };

  const openEditModal = (cat: AdminExploreCategoryItem) => {
    setEditingCat(cat);
    setCatForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      category_type: cat.category_type,
      cover_image: cat.cover_image ?? '',
      icon_url: cat.icon_url ?? '',
      accent_color: cat.accent_color ?? '#7C3AED',
      display_order: cat.display_order,
      is_active: cat.is_active,
      is_featured: cat.is_featured,
    });
    setCatModalOpen(true);
  };

  const ov = overviewQuery.data;
  const pref = ov?.preference_analytics;
  const interestedTotal = pref?.interested_count ?? 0;
  const notInterestedTotal = pref?.not_interested_count ?? 0;
  const prefDenom = Math.max(1, interestedTotal + notInterestedTotal);
  const interestedPct = Math.round((interestedTotal / prefDenom) * 100);

  const zeroCats = useMemo(
    () => (ov?.category_popularity ?? []).filter((c) => c.category_type !== 'verification' && c.active_count === 0),
    [ov],
  );

  const tabs: Array<{ id: TabKey; label: string; icon: typeof Compass; badge?: number }> = [
    { id: 'dashboard', label: 'Overview', icon: LayoutGrid },
    { id: 'categories', label: 'Categories', icon: Compass, badge: categories.length },
    { id: 'participants', label: 'Participants', icon: Users },
    { id: 'tonight', label: 'Free Tonight', icon: MoonStar, badge: ov?.free_tonight_active },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const inputClass =
    'h-10 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition focus:border-[var(--purple-primary)] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Top Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--purple-primary)]">
            <Sparkles className="h-3 w-3" />
            Discovery Engine
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Explore Management
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Curate all 20 Explore spaces, monitor real user preferences, Free Tonight live status, and match conversion.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/super-admin/verification"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--purple-primary)]" />
            Verification Queue
            <ExternalLink className="h-3 w-3 opacity-60" />
          </Link>
          <Button
            variant="outline"
            size="sm"
            loading={overviewQuery.isFetching || categoriesQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void invalidateExplore()}
          >
            Sync live
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={openCreateModal}
          >
            New Space
          </Button>
        </div>
      </div>

      {/* Sleek Pill Sub-Navigation */}
      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-sm">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition"
              style={
                active
                  ? {
                      background: 'var(--purple-gradient)',
                      color: '#FFFFFF',
                      boxShadow: 'var(--shadow-purple)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              {typeof t.badge === 'number' && t.badge > 0 && (
                <span
                  className="tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-extrabold"
                  style={{
                    backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'var(--bg-subtle)',
                    color: active ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ────────────────────── OVERVIEW / DASHBOARD TAB ────────────────────── */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          {/* Bento KPI Grid (Matching Purple Super Admin Dashboard aesthetic) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {/* Hero Gradient Card */}
            <div
              className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg"
              style={{ background: 'var(--purple-gradient)' }}
            >
              <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-xl" />
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white/85">Active Participations</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/15">
                  <Users className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="tabular-nums mt-3 text-4xl font-extrabold tracking-tight">
                {overviewQuery.isLoading ? '—' : ov?.active_participants ?? 0}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold">
                  <ArrowUpRight className="h-3 w-3" />
                  +{ov?.new_joins_today ?? 0} today
                </span>
                <span className="text-[11px] font-medium text-white/80">
                  across {ov?.active_categories ?? 0} spaces
                </span>
              </div>
            </div>

            {/* Free Tonight Live */}
            <div className="surface-card flex flex-col justify-between rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">Free Tonight Live</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
                  <MoonStar className="h-4 w-4" />
                </div>
              </div>
              <div className="tabular-nums mt-3 text-3xl font-extrabold text-[var(--text-primary)]">
                {overviewQuery.isLoading ? '—' : ov?.free_tonight_active ?? 0}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <Badge tone={(ov?.free_tonight_active ?? 0) > 0 ? 'success' : 'neutral'}>
                  {(ov?.free_tonight_active ?? 0) > 0 ? 'Live now' : 'Standby'}
                </Badge>
                <button
                  type="button"
                  onClick={() => setTab('tonight')}
                  className="cursor-pointer font-semibold text-[var(--purple-primary)] hover:underline"
                >
                  Inspect →
                </button>
              </div>
            </div>

            {/* Interest Requests & Conversion */}
            <div className="surface-card flex flex-col justify-between rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">Interests & Match Rate</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-pink-500/10 text-pink-500">
                  <HeartHandshake className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="tabular-nums text-3xl font-extrabold text-[var(--text-primary)]">
                  {overviewQuery.isLoading ? '—' : ov?.total_interest_requests ?? 0}
                </span>
                <span className="tabular-nums text-sm font-bold text-emerald-500">
                  {ov?.interest_conversion_pct ?? 0}% matched
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2 text-[11px] font-medium text-[var(--text-secondary)]">
                <span>{ov?.accepted_interests ?? 0} accepted</span>
                <span>·</span>
                <span>{ov?.pending_interests ?? 0} pending</span>
              </div>
            </div>

            {/* Saved User Preferences */}
            <div className="surface-card flex flex-col justify-between rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">Saved Preferences</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-500">
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
              </div>
              <div className="tabular-nums mt-3 text-3xl font-extrabold text-[var(--text-primary)]">
                {overviewQuery.isLoading ? '—' : pref?.total_records ?? 0}
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--text-secondary)]">
                  {pref?.updates_today ?? 0} today · {pref?.updates_this_month ?? 0} this mo
                </span>
                <Badge tone="purple">{interestedPct}% yes</Badge>
              </div>
            </div>
          </div>

          {/* Split Bento Row: Category Popularity + Preference Health & Top Activities */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <section className="surface-card rounded-3xl p-6 xl:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                    Category Popularity & Conversion
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Live opt-in counts ordered by mobile Explore grid sequence
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('categories')}
                  className="cursor-pointer text-xs font-bold text-[var(--purple-primary)] hover:underline"
                >
                  Manage all ({categories.length}) →
                </button>
              </div>
              {overviewQuery.isLoading ? (
                <div className="space-y-3">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-10 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />
                  ))}
                </div>
              ) : (
                <div className="max-h-[430px] space-y-3.5 overflow-y-auto pr-1">
                  {(ov?.category_popularity ?? []).map((cat) => {
                    const maxActive = Math.max(1, ...(ov?.category_popularity ?? []).map((c) => c.active_count));
                    const pct = cat.active_count > 0 ? Math.max(6, Math.round((cat.active_count / maxActive) * 100)) : 0;
                    const conv =
                      cat.interest_requests > 0
                        ? Math.round((cat.accepted_interests / cat.interest_requests) * 100)
                        : 0;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCatId(cat.id);
                          setTab('participants');
                        }}
                        className="group block w-full cursor-pointer rounded-2xl border border-transparent p-2.5 text-left transition hover:border-[var(--border-default)] hover:bg-[var(--bg-hover)]"
                      >
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full ring-4 ring-black/5 dark:ring-white/5"
                              style={{ backgroundColor: cat.accent_color || 'var(--purple-primary)' }}
                            />
                            <span className="truncate font-bold text-[var(--text-primary)]">{cat.name}</span>
                            <Badge tone="neutral">{cat.category_type}</Badge>
                          </div>
                          <div className="tabular-nums shrink-0 text-right font-semibold text-[var(--text-primary)]">
                            {cat.active_count} active
                            {cat.interest_requests > 0 ? (
                              <span className="ml-2 text-[var(--text-secondary)]">· {conv}% conv</span>
                            ) : null}
                          </div>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <div
                            className="h-full rounded-full transition-[width] duration-500"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: cat.accent_color || 'var(--purple-primary)',
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right column: Preference Ratio + Zero-User Opportunities + Popular Activities */}
            <div className="space-y-5 xl:col-span-5">
              <section className="surface-card rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                      Preference Sentiment
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Explicit user opt-in vs. opted-out records
                    </p>
                  </div>
                  <TrendingUp className="h-4 w-4 text-[var(--purple-primary)]" />
                </div>

                <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full transition-[width] duration-500"
                    style={{ width: `${interestedPct}%`, background: 'var(--purple-gradient)' }}
                  />
                  <div
                    className="h-full bg-zinc-400/60 transition-[width] duration-500"
                    style={{ width: `${100 - interestedPct}%` }}
                  />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
                    <div className="font-medium text-[var(--text-secondary)]">Interested</div>
                    <div className="tabular-nums mt-1 text-xl font-extrabold text-[var(--purple-primary)]">
                      {interestedTotal}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
                    <div className="font-medium text-[var(--text-secondary)]">Not Interested</div>
                    <div className="tabular-nums mt-1 text-xl font-extrabold text-[var(--text-primary)]">
                      {notInterestedTotal}
                    </div>
                  </div>
                </div>
              </section>

              <section className="surface-card rounded-3xl p-6">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                      Popular Activities
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Aggregated from user-selected preferences
                    </p>
                  </div>
                  <Flame className="h-4 w-4 text-orange-500" />
                </div>
                {(pref?.popular_activities ?? []).length === 0 ? (
                  <p className="rounded-2xl bg-[var(--bg-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
                    No activity selections recorded yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(pref?.popular_activities ?? []).map((act) => (
                      <span
                        key={act.activity}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)]"
                      >
                        {act.activity}
                        <span className="tabular-nums rounded-full bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--purple-primary)]">
                          {act.count}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </section>

              <section className="surface-card rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                      Growth Opportunities
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Spaces currently at 0 active opted-in users
                    </p>
                  </div>
                  <Badge tone={zeroCats.length > 0 ? 'warning' : 'success'}>
                    {zeroCats.length} spaces
                  </Badge>
                </div>
                {zeroCats.length === 0 ? (
                  <p className="mt-3 text-xs font-semibold text-emerald-500">
                    Every Explore space has active participants!
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {zeroCats.slice(0, 10).map((c) => (
                      <span
                        key={c.id}
                        className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]"
                      >
                        {c.name}
                      </span>
                    ))}
                    {zeroCats.length > 10 && (
                      <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                        +{zeroCats.length - 10} more
                      </span>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────── CATEGORIES TAB ────────────────────── */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <div className="surface-card flex flex-wrap items-center gap-3 rounded-2xl p-3.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Search spaces by name, slug, or description…"
                className={`${inputClass} w-full pl-9`}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TYPE_FILTERS.map((tf) => {
                const active = catTypeFilter === tf.id;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => setCatTypeFilter(tf.id)}
                    className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold transition"
                    style={
                      active
                        ? { background: 'var(--purple-gradient)', color: '#FFFFFF' }
                        : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }
                    }
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {categoriesQuery.isLoading
              ? [0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="surface-card h-52 animate-pulse rounded-3xl p-5" />
                ))
              : filteredCategories.map((cat) => {
                  const accent = cat.accent_color || '#7C3AED';
                  const conv =
                    (cat.interest_requests ?? 0) > 0
                      ? Math.round(((cat.accepted_interests ?? 0) / (cat.interest_requests ?? 1)) * 100)
                      : 0;
                  return (
                    <div
                      key={cat.id}
                      className="surface-card group flex flex-col justify-between rounded-3xl p-5 transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-white shadow-sm"
                              style={{
                                background: `linear-gradient(135deg, ${accent}, ${accent}CC)`,
                              }}
                            >
                              {cat.icon_url ? (
                                <img src={cat.icon_url} alt={cat.name} className="h-full w-full object-cover" />
                              ) : (
                                <Compass className="h-5 w-5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-extrabold text-[var(--text-primary)]">
                                {cat.name}
                              </h3>
                              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                                #{cat.display_order} · /{cat.slug}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <Badge tone={cat.is_active ? 'success' : 'danger'}>
                              {cat.is_active ? 'Active' : 'Archived'}
                            </Badge>
                            {cat.is_featured && <Badge tone="purple">Featured</Badge>}
                          </div>
                        </div>

                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {cat.description}
                        </p>

                        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[var(--bg-subtle)] p-2.5 text-center">
                          <div>
                            <div className="tabular-nums text-sm font-extrabold text-[var(--text-primary)]">
                              {cat.active_count ?? 0}
                            </div>
                            <div className="text-[10px] font-semibold text-[var(--text-muted)]">Active</div>
                          </div>
                          <div>
                            <div className="tabular-nums text-sm font-extrabold text-[var(--text-primary)]">
                              {cat.interest_requests ?? 0}
                            </div>
                            <div className="text-[10px] font-semibold text-[var(--text-muted)]">Requests</div>
                          </div>
                          <div>
                            <div className="tabular-nums text-sm font-extrabold text-emerald-500">
                              {conv}%
                            </div>
                            <div className="text-[10px] font-semibold text-[var(--text-muted)]">Match</div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border-default)] pt-3">
                        <Badge tone="neutral">{cat.category_type}</Badge>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="xs"
                            leftIcon={<Users className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setSelectedCatId(cat.id);
                              setTab('participants');
                            }}
                          >
                            Users
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            leftIcon={<Edit3 className="h-3 w-3" />}
                            onClick={() => openEditModal(cat)}
                          >
                            Edit
                          </Button>
                          {cat.is_active && (
                            <Button
                              variant="ghost"
                              size="xs"
                              leftIcon={<Archive className="h-3 w-3" />}
                              onClick={() => archiveMutation.mutate(cat.id)}
                            >
                              Archive
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
          </div>
        </div>
      )}

      {/* ────────────────────── PARTICIPANTS TAB ────────────────────── */}
      {tab === 'participants' && (
        <div className="space-y-4">
          <div className="surface-card flex flex-wrap items-center gap-3 rounded-2xl p-3.5">
            <select
              value={effectiveCatId}
              onChange={(e) => setSelectedCatId(e.target.value)}
              className={`${inputClass} min-w-[210px]`}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.active_count ?? 0})
                </option>
              ))}
            </select>
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={partSearch}
                onChange={(e) => setPartSearch(e.target.value)}
                placeholder="Search name, city, or user ID…"
                className={`${inputClass} w-full pl-9`}
              />
            </div>
            <select value={partStatus} onChange={(e) => setPartStatus(e.target.value)} className={inputClass}>
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="left">Left</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          <div className="surface-card overflow-x-auto rounded-3xl">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-default)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                <tr>
                  <th className="px-5 py-3.5">Member</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Preferences</th>
                  <th className="px-4 py-3.5">Area</th>
                  <th className="px-4 py-3.5">Joined</th>
                  <th className="px-4 py-3.5">Verification</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {participantsQuery.isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
                      Loading participants…
                    </td>
                  </tr>
                ) : (participantsQuery.data?.data ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-xs text-[var(--text-muted)]">
                      No participants have opted into this space with the selected filter yet.
                    </td>
                  </tr>
                ) : (
                  (participantsQuery.data?.data ?? []).map((p) => {
                    const acts = Array.isArray(p.preferences?.activities)
                      ? (p.preferences.activities as string[])
                      : [];
                    return (
                      <tr key={p.id} className="transition hover:bg-[var(--bg-hover)]">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-2xl bg-[var(--bg-subtle)] ring-2 ring-[var(--border-default)]">
                              {p.avatar_url ? (
                                <img src={p.avatar_url} alt={p.full_name} className="h-full w-full object-cover" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-xs font-extrabold text-[var(--purple-primary)]">
                                  {(p.full_name || '?').slice(0, 2).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="font-bold text-[var(--text-primary)]">
                                {p.full_name}
                                {p.age ? <span className="ml-1 text-xs font-medium text-[var(--text-muted)]">· {p.age}</span> : null}
                              </div>
                              <div className="flex items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
                                <span>{p.user_id.slice(0, 10)}…</span>
                                <CopyIdButton value={p.user_id} />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          {acts.length === 0 ? (
                            <span className="text-xs text-[var(--text-muted)]">—</span>
                          ) : (
                            <div className="flex max-w-[200px] flex-wrap gap-1">
                              {acts.slice(0, 3).map((a) => (
                                <Badge key={a} tone="purple">{a}</Badge>
                              ))}
                              {acts.length > 3 && <Badge tone="neutral">+{acts.length - 3}</Badge>}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                          {[p.city, p.state].filter(Boolean).join(', ') || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                          {formatDateTime(p.joined_at)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={p.is_verified ? 'success' : 'neutral'}>
                            {p.is_verified ? 'Verified' : p.verification_status || 'Unverified'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/super-admin/users/${p.user_id}`}
                              className="text-xs font-bold text-[var(--purple-primary)] hover:underline"
                            >
                              Profile
                            </Link>
                            {p.status === 'active' ? (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => partStatusMutation.mutate({ id: p.id, status: 'suspended' })}
                              >
                                Suspend
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => partStatusMutation.mutate({ id: p.id, status: 'active' })}
                              >
                                Restore
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ────────────────────── FREE TONIGHT LIVE TAB ────────────────────── */}
      {tab === 'tonight' && (
        <div className="surface-card overflow-x-auto rounded-3xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                  Free Tonight Live Availability
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Auto-refreshes every 15s · Approximate areas only (exact GPS never exposed)
                </p>
              </div>
            </div>
            <Badge tone={(tonightQuery.data?.active_count ?? 0) > 0 ? 'success' : 'neutral'}>
              {tonightQuery.data?.active_count ?? 0} live now
            </Badge>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-default)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              <tr>
                <th className="px-6 py-3.5">User</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Slot</th>
                <th className="px-4 py-3.5">Activities</th>
                <th className="px-4 py-3.5">Approx. Area</th>
                <th className="px-6 py-3.5">Expires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {(tonightQuery.data?.entries ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-xs text-[var(--text-muted)]">
                    No users are currently live on Free Tonight.
                  </td>
                </tr>
              ) : (
                (tonightQuery.data?.entries ?? []).map((t) => (
                  <tr key={t.id} className="transition hover:bg-[var(--bg-hover)]">
                    <td className="px-6 py-3.5 font-bold text-[var(--text-primary)]">
                      <div className="flex items-center gap-1.5">
                        <span>{t.full_name}</span>
                        <CopyIdButton value={t.user_id} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={t.effective_status === 'active' ? 'success' : 'neutral'}>
                        {t.effective_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[var(--text-primary)]">
                      {formatSlot(t.availability_slot)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(t.selected_activities ?? []).map((a) => (
                          <Badge key={a} tone="purple">{a}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                      {t.approximate_area || '—'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs text-[var(--text-muted)]">
                      {formatDateTime(t.available_until)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ────────────────────── ANALYTICS TAB ────────────────────── */}
      {tab === 'analytics' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[var(--text-primary)]">
              Engagement & Preference Analytics
            </h2>
            <div className="inline-flex gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
              {[7, 14, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition"
                  style={
                    days === d
                      ? { background: 'var(--purple-gradient)', color: '#FFFFFF' }
                      : { color: 'var(--text-secondary)' }
                  }
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>

          <div className="surface-card rounded-3xl p-6">
            <h3 className="mb-4 text-sm font-bold text-[var(--text-primary)]">
              Joins, Interests, Free Tonight & Preference Updates ({days} days)
            </h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ov?.daily_joins ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#23232B' : '#EBEBEF'} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: isDark ? '#9CA3AF' : '#6B7280' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: isDark ? '#9CA3AF' : '#6B7280' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#121216' : '#FFFFFF',
                      borderColor: isDark ? '#23232B' : '#EBEBEF',
                      color: isDark ? '#FAFAFC' : '#0D0D10',
                      borderRadius: '14px',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="joins" name="Category Joins" fill="#7B2CFF" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="interests" name="Interest Requests" fill="#EC4899" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="tonight" name="Free Tonight" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="preference_updates" name="Preference Updates" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="surface-card rounded-3xl p-6">
              <h3 className="mb-4 text-base font-extrabold text-[var(--text-primary)]">
                Preference Summary
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Total Saved Preferences</div>
                  <div className="tabular-nums mt-1 text-2xl font-extrabold text-[var(--text-primary)]">
                    {pref?.total_records ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Zero-User Spaces</div>
                  <div className="tabular-nums mt-1 text-2xl font-extrabold text-amber-500">
                    {pref?.zero_participant_categories ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Interested / Opt-Out</div>
                  <div className="tabular-nums mt-1 text-xl font-extrabold text-[var(--text-primary)]">
                    {interestedTotal} / {notInterestedTotal}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Updates Today / Month</div>
                  <div className="tabular-nums mt-1 text-xl font-extrabold text-[var(--purple-primary)]">
                    {pref?.updates_today ?? 0} / {pref?.updates_this_month ?? 0}
                  </div>
                </div>
              </div>
            </div>

            <div className="surface-card rounded-3xl p-6">
              <h3 className="mb-4 text-base font-extrabold text-[var(--text-primary)]">
                Most Popular Activities
              </h3>
              {(pref?.popular_activities ?? []).length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No user-selected activities recorded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {(pref?.popular_activities ?? []).map((act) => {
                    const max = Math.max(1, ...(pref?.popular_activities ?? []).map((x) => x.count));
                    const pct = Math.max(8, Math.round((act.count / max) * 100));
                    return (
                      <div key={act.activity} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[var(--text-primary)]">{act.activity}</span>
                          <span className="tabular-nums font-extrabold text-[var(--purple-primary)]">
                            {act.count}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, background: 'var(--purple-gradient)' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────── CREATE / EDIT MODAL WITH LIVE PREVIEW ────────────────────── */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Explore Space' : 'Create Explore Space'}
        description="Configure details, accent color, 3D icon URL, and preview how the card looks in the mobile app."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveCategoryMutation.isPending}
              onClick={() => saveCategoryMutation.mutate()}
            >
              {editingCat ? 'Save Changes' : 'Create Space'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
            {/* Live Mobile Reference Card Preview */}
            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
              <div className="text-xs">
                <div className="font-bold text-[var(--text-primary)]">Mobile Card Preview</div>
                <div className="text-[var(--text-secondary)]">
                  {catForm.cover_image ? 'Style B · Photo-fade card' : 'Style A · Pastel icon card'}
                </div>
              </div>
              <div
                className="relative h-40 w-32 overflow-hidden rounded-[22px] p-2.5 shadow-sm"
                style={{ backgroundColor: catForm.cover_image ? (catForm.accent_color || '#5CA8F2') : '#ADE4FC' }}
              >
                {catForm.cover_image ? (
                  <>
                    <img src={catForm.cover_image} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `linear-gradient(to bottom, transparent 30%, ${catForm.accent_color || '#5CA8F2'}CC 72%, ${catForm.accent_color || '#5CA8F2'} 100%)`,
                      }}
                    />
                  </>
                ) : null}
                <div className="relative flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-white px-2 py-0.5 text-[8px] font-extrabold text-[#141418]">
                      {catForm.category_type}
                    </span>
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold ${catForm.cover_image ? 'bg-white text-[#141418]' : 'bg-[#111114] text-white'}`}>
                      {catForm.cover_image ? '♡' : '↗'}
                    </span>
                  </div>
                  <div>
                    <div className={`truncate text-xs font-extrabold leading-tight ${catForm.cover_image ? 'text-white' : 'text-[#141418]'}`}>
                      {catForm.name || 'Space'}
                    </div>
                    <div className={`text-[9px] font-semibold ${catForm.cover_image ? 'text-white/85' : 'text-[#141418]/70'}`}>
                      0 users
                    </div>
                  </div>
                </div>
              </div>
            </div>

          <Field label="Name" required>
            <Input
              value={catForm.name}
              onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Weekend Coffee"
            />
          </Field>
          {!editingCat && (
            <Field label="Slug (optional)" hint="Auto-generated from name if left blank.">
              <Input
                value={catForm.slug}
                onChange={(e) => setCatForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="weekend-coffee"
              />
            </Field>
          )}
          <Field label="Description" required>
            <Textarea
              value={catForm.description}
              onChange={(e) => setCatForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Describe what members discover here..."
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Type">
              <Select
                value={catForm.category_type}
                onChange={(e) => setCatForm((f) => ({ ...f, category_type: e.target.value as ExploreCategoryType }))}
              >
                <option value="relationship">Relationship</option>
                <option value="social">Social</option>
                <option value="tonight">Free Tonight</option>
                <option value="travel">Travel</option>
                <option value="verification">Verification</option>
              </Select>
            </Field>
            <Field label="Order">
              <Input
                type="number"
                value={catForm.display_order}
                onChange={(e) => setCatForm((f) => ({ ...f, display_order: Number(e.target.value) }))}
              />
            </Field>
            <Field label="Accent Color">
              <Input
                type="color"
                value={catForm.accent_color}
                onChange={(e) => setCatForm((f) => ({ ...f, accent_color: e.target.value }))}
                className="h-10 cursor-pointer p-1"
              />
            </Field>
          </div>
          <Field label="Editorial Cover Photo URL (optional)" hint="Enables Style B full-bleed photo-fade card on mobile.">
            <Input
              value={catForm.cover_image}
              onChange={(e) => setCatForm((f) => ({ ...f, cover_image: e.target.value }))}
              placeholder="https://..."
            />
          </Field>
          <Field label="Icon URL (optional)" hint="Overrides the minimalist icon in detail headers.">
            <Input
              value={catForm.icon_url}
              onChange={(e) => setCatForm((f) => ({ ...f, icon_url: e.target.value }))}
              placeholder="https://..."
            />
          </Field>
          <div className="flex items-center gap-6 pt-1 text-xs font-semibold text-[var(--text-primary)]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={catForm.is_active}
                onChange={(e) => setCatForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="h-4 w-4 accent-[var(--purple-primary)]"
              />
              Active
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={catForm.is_featured}
                onChange={(e) => setCatForm((f) => ({ ...f, is_featured: e.target.checked }))}
                className="h-4 w-4 accent-[var(--purple-primary)]"
              />
              Featured
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}
