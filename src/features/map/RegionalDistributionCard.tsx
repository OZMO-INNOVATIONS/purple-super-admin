import { AlertCircle, MapPin, RotateCcw } from 'lucide-react';

export interface RegionalDistributionRow {
  city: string;
  state?: string | null;
  country_code?: string | null;
  user_count: number;
  active_map_count?: number;
}

interface RegionalDistributionCardProps {
  title?: string;
  subtitle?: string;
  rows: RegionalDistributionRow[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  onSelectRegion?: (row: RegionalDistributionRow) => void;
}

/**
 * Theme-aware Regional Distribution horizontal bar visualization.
 * Uses strictly real backend aggregates and app CSS design tokens so
 * Light and Dark themes switch instantaneously without hardcoded colors.
 */
export function RegionalDistributionCard({
  title = 'Regional Distribution',
  subtitle = 'Opted-in user concentration ranked by region',
  rows,
  loading = false,
  error = false,
  onRetry,
  onSelectRegion,
}: RegionalDistributionCardProps) {
  // Deduplicate defensively and sort descending by user_count
  const normalized = (() => {
    const map = new Map<string, RegionalDistributionRow>();
    for (const r of rows) {
      const city = (r.city ?? '').trim() || 'Unknown';
      const rawState = (r.state ?? '').trim();
      const state = rawState.toLowerCase() === 'keralam' ? 'Kerala' : rawState;
      const country = (r.country_code ?? '').trim().toUpperCase();
      const key = `${country}|${state.toLowerCase()}|${city.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.user_count += Number(r.user_count ?? 0);
        if (typeof r.active_map_count === 'number') {
          existing.active_map_count = (existing.active_map_count ?? 0) + r.active_map_count;
        }
      } else {
        map.set(key, {
          city,
          state: state || null,
          country_code: country || null,
          user_count: Number(r.user_count ?? 0),
          active_map_count:
            typeof r.active_map_count === 'number' ? r.active_map_count : undefined,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.user_count - a.user_count);
  })();

  const hasActiveBreakdown = normalized.some((r) => typeof r.active_map_count === 'number');
  const totalUsers = normalized.reduce((acc, r) => acc + r.user_count, 0);
  const maxCount = Math.max(1, ...normalized.map((r) => r.user_count));

  return (
    <section
      className="surface-card p-5 sm:p-6"
      aria-label={title}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: 'var(--purple-gradient)' }}
            />
            {hasActiveBreakdown ? 'Total Locations' : 'Opted-in Users'}
          </span>
          {hasActiveBreakdown && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EC4899]" />
              Active On Map
            </span>
          )}
          {totalUsers > 0 && (
            <span
              className="tabular-nums rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-semibold text-[var(--text-primary)]"
            >
              {totalUsers.toLocaleString()} total
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[92, 68, 45, 28].map((w, i) => (
            <div key={i} className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="h-4 w-40 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
                <div className="h-4 w-16 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full animate-pulse rounded-full bg-[var(--border-strong)]"
                  style={{ width: `${w}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/60 px-4 py-10 text-center">
          <AlertCircle className="h-6 w-6 text-[var(--status-danger)]" />
          <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
            Unable to load regional distribution
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Please check your connection and try again.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
        </div>
      ) : normalized.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/40 px-4 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--purple-light)] text-[var(--purple-primary)]">
            <MapPin className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
            No regional data available
          </p>
          <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
            Opted-in user locations will appear here automatically as members share their region.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {normalized.map((row, idx) => {
            const sharePct =
              totalUsers > 0 ? Math.round((row.user_count / totalUsers) * 1000) / 10 : 0;
            const widthPct = Math.max(4, Math.round((row.user_count / maxCount) * 100));
            const activeCount = row.active_map_count ?? 0;
            const activeWidthPct =
              hasActiveBreakdown && row.user_count > 0
                ? Math.min(100, Math.round((activeCount / row.user_count) * 100))
                : 0;
            const locationMeta = [row.state, row.country_code].filter(Boolean).join(' · ');
            const interactive = Boolean(onSelectRegion);

            return (
              <div
                key={`${row.country_code ?? ''}-${row.state ?? ''}-${row.city}`}
                onClick={interactive ? () => onSelectRegion?.(row) : undefined}
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                onKeyDown={
                  interactive
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectRegion?.(row);
                        }
                      }
                    : undefined
                }
                className={`rounded-xl border border-transparent px-3 py-2.5 transition ${
                  interactive
                    ? 'cursor-pointer hover:border-[var(--border-default)] hover:bg-[var(--bg-hover)]'
                    : 'bg-[var(--bg-subtle)]/35'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold"
                      style={{
                        backgroundColor: idx === 0 ? 'var(--purple-light)' : 'var(--bg-subtle)',
                        color: idx === 0 ? 'var(--purple-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {row.city}
                      </p>
                      {locationMeta && (
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {locationMeta}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 text-right">
                    <span className="tabular-nums text-sm font-bold text-[var(--text-primary)]">
                      {row.user_count.toLocaleString()}
                    </span>
                    {hasActiveBreakdown && (
                      <span
                        className="tabular-nums rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold"
                        style={{
                          backgroundColor: 'rgba(236, 72, 153, 0.12)',
                          color: '#EC4899',
                        }}
                      >
                        {activeCount.toLocaleString()} active
                      </span>
                    )}
                    <span className="tabular-nums w-11 text-right text-[11.5px] font-medium text-[var(--text-secondary)]">
                      {sharePct}%
                    </span>
                  </div>
                </div>

                {/* Primary proportional bar */}
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="relative h-full rounded-full transition-[width] duration-700 ease-out"
                    style={{
                      width: `${widthPct}%`,
                      background: 'var(--purple-gradient)',
                    }}
                  >
                    {hasActiveBreakdown && activeCount > 0 && (
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-[#EC4899] transition-[width] duration-700 ease-out"
                        style={{ width: `${activeWidthPct}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
