import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Crosshair,
  ExternalLink,
  Flame,
  Globe2,
  Loader2,
  MapPin,
  MapPinOff,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
  TrendingUp,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '@/app/providers/ThemeProvider';
import { StatusBadge } from '@/components/ui/Badge';
import { CopyIdButton } from '@/components/ui/CopyIdButton';
import { adminApi } from '@/services/api/adminApi';
import { normalizeErrorMessage } from '@/services/api/errors';
import type {
  AdminMapDistributionCell,
  AdminMapDistributionCity,
  AdminMapDistributionCountry,
  AdminMapSearchResult,
  AdminMapSearchUserSummary,
} from '@/types/api';
import { RegionalDistributionCard } from './RegionalDistributionCard';

const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanPastedId(raw: string): string {
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getInitials(name?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function buildCountriesGeoJson(
  items: AdminMapDistributionCountry[],
): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: items.map((c) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [c.center_lon, c.center_lat] },
      properties: { label: c.country_code, count: c.user_count, level: 'country' },
    })),
  };
}

function buildCitiesGeoJson(
  items: AdminMapDistributionCity[],
): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: items.map((c) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [c.center_lon, c.center_lat] },
      properties: {
        label: c.city,
        subtitle: `${c.state} · ${c.country_code}`,
        count: c.user_count,
        level: 'city',
      },
    })),
  };
}

function buildCellsGeoJson(
  items: AdminMapDistributionCell[],
): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: items.map((c) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [c.cell_lon, c.cell_lat] },
      properties: {
        label: `${c.city} Area`,
        subtitle: `${c.state} · ~2.2 km cell`,
        count: c.user_count,
        level: 'cell',
      },
    })),
  };
}

function buildSelectedMarkerElement(user?: AdminMapSearchUserSummary | null): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'relative flex items-center justify-center';
  wrap.style.width = '64px';
  wrap.style.height = '64px';

  const pulse = document.createElement('span');
  pulse.style.position = 'absolute';
  pulse.style.inset = '4px';
  pulse.style.borderRadius = '9999px';
  pulse.style.background = 'rgba(124, 58, 237, 0.24)';
  pulse.style.border = '2px solid rgba(124, 58, 237, 0.55)';
  pulse.style.animation = 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite';
  wrap.appendChild(pulse);

  const ring = document.createElement('div');
  ring.style.position = 'relative';
  ring.style.width = '48px';
  ring.style.height = '48px';
  ring.style.borderRadius = '9999px';
  ring.style.padding = '2.5px';
  ring.style.background = 'linear-gradient(135deg, #7C3AED, #EC4899)';
  ring.style.boxShadow = '0 8px 22px rgba(124, 58, 237, 0.35)';
  ring.style.cursor = 'pointer';

  const inner = document.createElement('div');
  inner.style.width = '100%';
  inner.style.height = '100%';
  inner.style.borderRadius = '9999px';
  inner.style.overflow = 'hidden';
  inner.style.background = '#F3E8FF';
  inner.style.border = '2px solid #ffffff';
  inner.style.display = 'flex';
  inner.style.alignItems = 'center';
  inner.style.justifyContent = 'center';
  inner.style.fontSize = '14px';
  inner.style.fontWeight = '700';
  inner.style.color = '#6D28D9';

  const fallback = () => {
    inner.innerHTML = '';
    inner.textContent = getInitials(user?.full_name);
  };

  if (user?.avatar_url) {
    const img = document.createElement('img');
    img.src = user.avatar_url;
    img.alt = user.full_name || 'User';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.display = 'block';
    img.onerror = fallback;
    inner.appendChild(img);
  } else {
    fallback();
  }

  ring.appendChild(inner);
  wrap.appendChild(ring);
  return wrap;
}

type SearchStateKind =
  | { kind: 'idle' }
  | { kind: 'loading'; id: string }
  | { kind: 'invalid'; message: string }
  | { kind: 'not_found'; id: string; message: string }
  | { kind: 'no_location'; id: string; message: string; result: AdminMapSearchResult }
  | { kind: 'found'; id: string; result: AdminMapSearchResult }
  | { kind: 'error'; id: string; message: string };

/** Full-screen map skeleton driven strictly by CSS variables (Light + Dark safe). */
function FullMapSkeleton() {
  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-between overflow-hidden rounded-[22px] p-4"
      style={{ backgroundColor: 'var(--bg-subtle)' }}
      aria-label="Loading map"
    >
      <div
        className="pointer-events-none absolute inset-0 animate-pulse"
        style={{
          background:
            'radial-gradient(circle at 28% 40%, rgba(123,44,255,0.09), transparent 45%), radial-gradient(circle at 72% 65%, rgba(236,72,153,0.07), transparent 42%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--border-strong) 1px, transparent 1px), linear-gradient(to bottom, var(--border-strong) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div
          className="h-11 w-full max-w-md animate-pulse rounded-2xl border border-[var(--border-default)]"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        />
        <div className="flex flex-col gap-2">
          <div
            className="h-20 w-10 animate-pulse rounded-2xl border border-[var(--border-default)]"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          />
          <div
            className="h-10 w-10 animate-pulse rounded-2xl border border-[var(--border-default)]"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          />
        </div>
      </div>

      <div className="pointer-events-none relative z-0 flex flex-1 items-center justify-center">
        <div className="relative h-48 w-72">
          <span
            className="absolute left-8 top-6 h-11 w-11 animate-pulse rounded-full border-4 border-[var(--bg-surface)]"
            style={{ backgroundColor: 'var(--purple-light)' }}
          />
          <span
            className="absolute right-10 top-14 h-14 w-14 animate-pulse rounded-full border-4 border-[var(--bg-surface)]"
            style={{ backgroundColor: 'var(--purple-light)' }}
          />
          <span
            className="absolute bottom-6 left-24 h-10 w-10 animate-pulse rounded-full border-4 border-[var(--bg-surface)]"
            style={{ backgroundColor: 'var(--border-strong)' }}
          />
        </div>
      </div>

      <div className="relative z-10 flex items-end justify-between gap-3">
        <div
          className="h-8 w-64 animate-pulse rounded-full border border-[var(--border-default)]"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        />
        <div
          className="h-9 w-24 animate-pulse rounded-full border border-[var(--border-default)]"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        />
      </div>
    </div>
  );
}

/**
 * Privacy-safe Super Admin Geographic User Distribution Map & Exact Customer ID Lookup.
 *
 * - Strictly driven by global `ThemeProvider` & CSS design tokens (ZERO `dark:` Tailwind classes).
 * - Light & Dark theme switch immediately with zero reload or flicker.
 * - Integrated Customer ID search with abort/sequence guards & distinct result states.
 */
export function MapDistributionView({ styleUrl }: { styleUrl?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const [segment, setSegment] = useState<'all' | 'active' | 'recent' | 'new'>('all');
  const [days, setDays] = useState<string>('all');
  const [country, setCountry] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [city, setCity] = useState('');
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [mapReady, setMapReady] = useState(false);

  const [searchIdInput, setSearchIdInput] = useState('');
  const [searchState, setSearchState] = useState<SearchStateKind>({ kind: 'idle' });
  const [avatarFailed, setAvatarFailed] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const loadedRef = useRef(false);
  const fittedRef = useRef(false);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const selectedMarkerRef = useRef<maplibregl.Marker | null>(null);
  const pendingSearchRef = useRef<AdminMapSearchResult | null>(null);
  const searchSeqRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const totalRepresentedRef = useRef(0);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const initialStyleRef = useRef(styleUrl || DEFAULT_STYLE_URL);

  const query = useQuery({
    queryKey: ['admin-map-distribution', segment, days, country, stateFilter, city],
    queryFn: ({ signal }) =>
      adminApi.getMapDistribution(
        {
          segment,
          days: days === 'all' ? undefined : Number(days),
          country: country || undefined,
          state: stateFilter || undefined,
          city: city || undefined,
        },
        signal,
      ),
    staleTime: 30_000,
  });

  const dist = query.data?.data;
  const summary = dist?.summary;
  const countries = useMemo(() => dist?.countries ?? [], [dist?.countries]);
  const cities = useMemo(() => dist?.cities ?? [], [dist?.cities]);
  const cells = useMemo(() => dist?.cells ?? [], [dist?.cells]);
  const filterOpts = dist?.filter_options;

  const totalRepresented = summary?.represented_users ?? 0;
  totalRepresentedRef.current = totalRepresented;

  const removeSelectedMarker = useCallback(() => {
    selectedMarkerRef.current?.remove();
    selectedMarkerRef.current = null;
    pendingSearchRef.current = null;
  }, []);

  const mountSelectedMarkerAndFocus = useCallback(
    (data: AdminMapSearchResult) => {
      const map = mapRef.current;
      if (!map || !loadedRef.current) {
        pendingSearchRef.current = data;
        return;
      }
      if (
        !data.location_available ||
        typeof data.cell_lat !== 'number' ||
        typeof data.cell_lon !== 'number'
      ) {
        removeSelectedMarker();
        return;
      }

      const coords: [number, number] = [data.cell_lon, data.cell_lat];
      selectedMarkerRef.current?.remove();
      popupRef.current?.remove();

      const el = buildSelectedMarkerElement(data.user);
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(coords)
        .addTo(map);
      selectedMarkerRef.current = marker;

      (map.getSource('dist-search-highlight') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: coords },
            properties: {},
          },
        ],
      });

      map.flyTo({ center: coords, zoom: 12.2, speed: 1.25, essential: true });
      pendingSearchRef.current = null;
    },
    [removeSelectedMarker],
  );

  const clearCustomerSearch = useCallback(() => {
    searchSeqRef.current += 1;
    searchAbortRef.current?.abort();
    searchAbortRef.current = null;
    setSearchIdInput('');
    setSearchState({ kind: 'idle' });
    setAvatarFailed(false);
    popupRef.current?.remove();
    removeSelectedMarker();
    const map = mapRef.current;
    if (map && loadedRef.current) {
      (map.getSource('dist-search-highlight') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: [],
      });
    }
  }, [removeSelectedMarker]);

  const handleCustomerSearch = useCallback(
    async (rawOverride?: string) => {
      const cleaned = cleanPastedId(rawOverride ?? searchIdInput);
      setSearchIdInput(cleaned);
      setAvatarFailed(false);

      if (!cleaned) {
        clearCustomerSearch();
        return;
      }

      if (!UUID_RE.test(cleaned)) {
        searchSeqRef.current += 1;
        searchAbortRef.current?.abort();
        removeSelectedMarker();
        setSearchState({
          kind: 'invalid',
          message: 'Enter a valid exact Customer ID (UUID).',
        });
        return;
      }

      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      const seq = ++searchSeqRef.current;

      setSearchState({ kind: 'loading', id: cleaned });

      try {
        const res = await adminApi.searchMapCustomer(cleaned, controller.signal);
        if (seq !== searchSeqRef.current) return;

        const data = res.data;
        if (!data.found) {
          removeSelectedMarker();
          (
            mapRef.current?.getSource('dist-search-highlight') as
              | maplibregl.GeoJSONSource
              | undefined
          )?.setData({ type: 'FeatureCollection', features: [] });
          setSearchState({
            kind: 'not_found',
            id: cleaned,
            message: 'No customer found with this ID.',
          });
          return;
        }

        if (
          !data.location_available ||
          typeof data.cell_lat !== 'number' ||
          typeof data.cell_lon !== 'number'
        ) {
          removeSelectedMarker();
          (
            mapRef.current?.getSource('dist-search-highlight') as
              | maplibregl.GeoJSONSource
              | undefined
          )?.setData({ type: 'FeatureCollection', features: [] });
          setSearchState({
            kind: 'no_location',
            id: cleaned,
            message: 'User found, but location is unavailable.',
            result: data,
          });
          return;
        }

        setSearchState({ kind: 'found', id: cleaned, result: data });
        mountSelectedMarkerAndFocus(data);
      } catch (err) {
        if (seq !== searchSeqRef.current) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        removeSelectedMarker();
        setSearchState({
          kind: 'error',
          id: cleaned,
          message: normalizeErrorMessage(err, 'Failed to fetch customer location.'),
        });
      }
    },
    [clearCustomerSearch, mountSelectedMarkerAndFocus, removeSelectedMarker, searchIdInput],
  );

  const fitToData = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (cities.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      for (const c of cities) bounds.extend([c.center_lon, c.center_lat]);
      map.fitBounds(bounds, { padding: 84, maxZoom: 11, duration: 550 });
    } else if (countries.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      for (const c of countries) bounds.extend([c.center_lon, c.center_lat]);
      map.fitBounds(bounds, { padding: 84, maxZoom: 6, duration: 550 });
    }
  }, [cities, countries]);

  // Initialize MapLibre ONCE (theme, filters, and search NEVER recreate it)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyleRef.current,
      center: [76.9366, 8.5241],
      zoom: 5,
      attributionControl: { compact: true },
    });

    map.on('load', () => {
      loadedRef.current = true;
      map.addSource('dist-countries', { type: 'geojson', data: buildCountriesGeoJson([]) });
      map.addSource('dist-cities', { type: 'geojson', data: buildCitiesGeoJson([]) });
      map.addSource('dist-cells', { type: 'geojson', data: buildCellsGeoJson([]) });
      map.addSource('dist-search-highlight', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'dist-heatmap',
        type: 'heatmap',
        source: 'dist-cells',
        paint: {
          'heatmap-weight': ['interpolate', ['linear'], ['get', 'count'], 1, 0.25, 10, 0.7, 50, 1],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 2, 0.7, 13, 1.4],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 2, 22, 10, 38, 14, 52],
          'heatmap-opacity': 0.68,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0, 'rgba(124,58,237,0)',
            0.25, 'rgba(167,139,250,0.45)',
            0.55, 'rgba(124,58,237,0.72)',
            0.85, 'rgba(236,72,153,0.84)',
            1, 'rgba(190,24,93,0.95)',
          ],
        },
      });

      map.addLayer({
        id: 'dist-country-circles',
        type: 'circle',
        source: 'dist-countries',
        maxzoom: 5.5,
        paint: {
          'circle-color': '#7B2CFF',
          'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 20, 20, 30, 100, 42],
          'circle-opacity': 0.92,
          'circle-stroke-width': 3,
          'circle-stroke-color': '#ffffff',
        },
      });
      map.addLayer({
        id: 'dist-country-labels',
        type: 'symbol',
        source: 'dist-countries',
        maxzoom: 5.5,
        layout: {
          'text-field': ['concat', ['get', 'label'], '\n', ['to-string', ['get', 'count']]],
          'text-size': 12,
          'text-font': ['Noto Sans Bold'],
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#ffffff' },
      });

      map.addLayer({
        id: 'dist-city-circles',
        type: 'circle',
        source: 'dist-cities',
        minzoom: 5.5,
        maxzoom: 11.5,
        paint: {
          'circle-color': ['interpolate', ['linear'], ['get', 'count'], 1, '#8B5CF6', 10, '#7B2CFF', 50, '#EC4899'],
          'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 18, 10, 26, 50, 38],
          'circle-opacity': 0.92,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        },
      });
      map.addLayer({
        id: 'dist-city-labels',
        type: 'symbol',
        source: 'dist-cities',
        minzoom: 5.5,
        maxzoom: 11.5,
        layout: {
          'text-field': ['concat', ['get', 'label'], '\n', ['to-string', ['get', 'count']], ' users'],
          'text-size': 11,
          'text-font': ['Noto Sans Bold'],
          'text-allow-overlap': true,
          'text-offset': [0, 2.5],
        },
        paint: {
          'text-color': isDarkRef.current ? '#FAFAFC' : '#0D0D10',
          'text-halo-color': isDarkRef.current ? '#121216' : '#FFFFFF',
          'text-halo-width': 1.8,
        },
      });

      map.addLayer({
        id: 'dist-cell-circles',
        type: 'circle',
        source: 'dist-cells',
        minzoom: 11.5,
        paint: {
          'circle-color': ['interpolate', ['linear'], ['get', 'count'], 1, '#A78BFA', 5, '#7B2CFF', 20, '#DB2777'],
          'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 16, 10, 26, 40, 36],
          'circle-opacity': 0.85,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        },
      });
      map.addLayer({
        id: 'dist-cell-labels',
        type: 'symbol',
        source: 'dist-cells',
        minzoom: 11.5,
        layout: {
          'text-field': ['to-string', ['get', 'count']],
          'text-size': 12,
          'text-font': ['Noto Sans Bold'],
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#ffffff' },
      });

      map.addLayer({
        id: 'dist-search-halo',
        type: 'circle',
        source: 'dist-search-highlight',
        paint: {
          'circle-color': 'rgba(123,44,255,0.16)',
          'circle-radius': 46,
          'circle-stroke-width': 2,
          'circle-stroke-color': 'rgba(123,44,255,0.48)',
        },
      });

      const showAggregatePopup = (e: maplibregl.MapLayerMouseEvent) => {
        const f = e.features?.[0];
        if (!f) return;
        const p = f.properties ?? {};
        const count = Number(p.count ?? 0);
        const repTotal = totalRepresentedRef.current;
        const pct = repTotal > 0 ? Math.round((count / repTotal) * 1000) / 10 : 0;
        const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
        const dark = isDarkRef.current;
        const html = `
          <div style="min-width:175px;font-family:system-ui,sans-serif;background:${dark ? '#121216' : '#FFFFFF'};color:${dark ? '#FAFAFC' : '#0D0D10'};padding:4px 2px">
            <div style="font-weight:700;font-size:13px">${escapeHtml(String(p.label ?? 'Region'))}</div>
            ${p.subtitle ? `<div style="font-size:11px;color:${dark ? '#9CA3AF' : '#6B7280'};margin-bottom:6px">${escapeHtml(String(p.subtitle))}</div>` : ''}
            <div style="font-size:12px"><b>${count}</b> opted-in user${count === 1 ? '' : 's'}</div>
            <div style="font-size:10.5px;color:${dark ? '#6B7280' : '#9CA3AF'};margin-top:4px">${pct > 0 ? `${pct}% of view · ` : ''}Aggregated region only</div>
          </div>`;
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({ offset: 14, closeButton: false })
          .setLngLat(coords)
          .setHTML(html)
          .addTo(map);
      };

      for (const layerId of ['dist-country-circles', 'dist-city-circles', 'dist-cell-circles']) {
        map.on('click', layerId, (e) => {
          showAggregatePopup(e);
          const f = e.features?.[0];
          if (f && layerId === 'dist-country-circles') {
            const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
            map.easeTo({ center: coords, zoom: 7.5, duration: 500 });
          } else if (f && layerId === 'dist-city-circles') {
            const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
            map.easeTo({ center: coords, zoom: 12.2, duration: 500 });
          }
        });
        map.on('mouseenter', layerId, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = '';
        });
      }

      setMapReady(true);

      if (pendingSearchRef.current) {
        mountSelectedMarkerAndFocus(pendingSearchRef.current);
      }
    });

    mapRef.current = map;
    return () => {
      searchAbortRef.current?.abort();
      loadedRef.current = false;
      selectedMarkerRef.current?.remove();
      selectedMarkerRef.current = null;
      popupRef.current?.remove();
      popupRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [mountSelectedMarkerAndFocus]);

  // Keep city label contrast & popup synced immediately when theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    if (map.getLayer('dist-city-labels')) {
      map.setPaintProperty('dist-city-labels', 'text-color', isDark ? '#FAFAFC' : '#0D0D10');
      map.setPaintProperty('dist-city-labels', 'text-halo-color', isDark ? '#121216' : '#FFFFFF');
    }
    popupRef.current?.remove();
  }, [isDark, mapReady]);

  // Update GeoJSON sources smoothly when distribution data changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    (map.getSource('dist-countries') as maplibregl.GeoJSONSource | undefined)?.setData(
      buildCountriesGeoJson(countries),
    );
    (map.getSource('dist-cities') as maplibregl.GeoJSONSource | undefined)?.setData(
      buildCitiesGeoJson(cities),
    );
    (map.getSource('dist-cells') as maplibregl.GeoJSONSource | undefined)?.setData(
      buildCellsGeoJson(cells),
    );
    if (!fittedRef.current && (cities.length > 0 || countries.length > 0)) {
      fittedRef.current = true;
      fitToData();
    }
  }, [countries, cities, cells, mapReady, fitToData]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !map.getLayer('dist-heatmap')) return;
    map.setLayoutProperty('dist-heatmap', 'visibility', showHeatmap ? 'visible' : 'none');
  }, [showHeatmap, mapReady]);

  const showInitialSkeleton = !mapReady || query.isLoading;
  const selectedResult =
    searchState.kind === 'found' || searchState.kind === 'no_location'
      ? searchState.result
      : null;
  const selectedUser = selectedResult?.user ?? null;

  const selectClass =
    'h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] pl-3.5 pr-9 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:border-[var(--border-strong)] focus:border-[var(--purple-primary)] focus:outline-none';

  return (
    <div className="space-y-4">
      {/* Compact aggregate KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Represented On Map</span>
            <Users className="h-4 w-4 text-[var(--purple-primary)]" />
          </div>
          {query.isLoading ? (
            <div className="mt-2 h-7 w-16 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
          ) : (
            <div className="tabular-nums mt-1.5 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {summary?.represented_users ?? 0}
            </div>
          )}
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            of {summary?.total_registered_users ?? 0} registered ({summary?.opted_out_users ?? 0} opted out)
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Countries</span>
            <Globe2 className="h-4 w-4 text-[var(--status-success)]" />
          </div>
          {query.isLoading ? (
            <div className="mt-2 h-7 w-12 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
          ) : (
            <div className="tabular-nums mt-1.5 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {summary?.countries_count ?? 0}
            </div>
          )}
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            Opted-in regions only
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Cities</span>
            <MapPin className="h-4 w-4 text-[var(--purple-secondary)]" />
          </div>
          {query.isLoading ? (
            <div className="mt-2 h-7 w-12 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
          ) : (
            <div className="tabular-nums mt-1.5 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {summary?.cities_count ?? 0}
            </div>
          )}
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            Across {summary?.states_count ?? 0} states/regions
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Top Concentration</span>
            <TrendingUp className="h-4 w-4 text-[#EC4899]" />
          </div>
          {query.isLoading ? (
            <div className="mt-2 h-6 w-32 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
          ) : (
            <div className="mt-1.5 truncate text-lg font-bold tracking-tight text-[var(--text-primary)]">
              {summary?.top_region?.label ?? '—'}
            </div>
          )}
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {summary?.top_region
              ? `${summary.top_region.count} opted-in users`
              : 'No data in current filter'}
          </div>
        </div>
      </div>

      {/* Filter Toolbar (custom chevron dropdowns with balanced padding) */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[165px]">
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value as 'all' | 'active' | 'recent' | 'new')}
            className={selectClass}
          >
            <option value="all">All Eligible Users</option>
            <option value="active">Active Accounts</option>
            <option value="recent">Recently Active (7d)</option>
            <option value="new">New Registrations</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
        </div>

        <div className="relative min-w-[135px]">
          <select value={days} onChange={(e) => setDays(e.target.value)} className={selectClass}>
            <option value="all">All Time</option>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
        </div>

        <div className="relative min-w-[140px]">
          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setStateFilter('');
              setCity('');
            }}
            className={selectClass}
          >
            <option value="">All Countries</option>
            {(filterOpts?.countries ?? []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
        </div>

        <div className="relative min-w-[135px]">
          <select
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setCity('');
            }}
            className={selectClass}
          >
            <option value="">All States</option>
            {(filterOpts?.states ?? []).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
        </div>

        <div className="relative min-w-[135px]">
          <select value={city} onChange={(e) => setCity(e.target.value)} className={selectClass}>
            <option value="">All Cities</option>
            {(filterOpts?.cities ?? []).map((ci) => (
              <option key={ci} value={ci}>{ci}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
        </div>
      </div>

      {/* Main Interactive Map Container */}
      <div
        className="relative h-[600px] min-h-[480px] w-full overflow-hidden rounded-[22px] border border-[var(--border-default)] shadow-[var(--shadow-sm)]"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div
          ref={containerRef}
          className={`h-full w-full transition-[filter,opacity] duration-500 ${
            showInitialSkeleton ? 'opacity-0' : 'opacity-100'
          }`}
          style={
            isDark
              ? { filter: 'invert(0.92) hue-rotate(195deg) saturate(0.82) brightness(0.95)' }
              : undefined
          }
        />

        {showInitialSkeleton && <FullMapSkeleton />}

        {/* Floating Customer ID Search Bar + Distinct Result States */}
        {!showInitialSkeleton && (
          <div className="pointer-events-none absolute left-4 right-16 top-4 z-20 flex flex-col items-start gap-2.5 sm:right-auto sm:w-[440px]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCustomerSearch();
              }}
              className="pointer-events-auto flex h-12 w-full items-center gap-1.5 rounded-2xl border border-[var(--border-default)] pl-3.5 pr-1.5 backdrop-blur-md"
              style={{
                backgroundColor: 'var(--bg-surface)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchIdInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchIdInput(val);
                  if (!cleanPastedId(val)) clearCustomerSearch();
                }}
                onPaste={(e) => {
                  const pasted = cleanPastedId(e.clipboardData.getData('text'));
                  if (pasted) {
                    e.preventDefault();
                    setSearchIdInput(pasted);
                    if (UUID_RE.test(pasted)) {
                      void handleCustomerSearch(pasted);
                    }
                  }
                }}
                placeholder="Paste exact Customer ID (UUID)…"
                aria-label="Search customer by exact UUID"
                className="min-w-0 flex-1 bg-transparent py-1.5 font-mono text-xs text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {searchIdInput && (
                <button
                  type="button"
                  onClick={clearCustomerSearch}
                  aria-label="Clear search"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="submit"
                disabled={searchState.kind === 'loading'}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
                style={{ background: 'var(--purple-gradient)' }}
              >
                {searchState.kind === 'loading' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span>Find</span>
                )}
              </button>
            </form>

            {searchState.kind === 'invalid' && (
              <div
                className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--status-warning-bg)',
                  borderColor: 'var(--status-warning)',
                  color: 'var(--status-warning)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{searchState.message}</span>
              </div>
            )}

            {searchState.kind === 'not_found' && (
              <div
                className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-[var(--border-default)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <UserX className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                <span>{searchState.message}</span>
              </div>
            )}

            {searchState.kind === 'error' && (
              <div
                className="pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger)',
                  color: 'var(--status-danger)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{searchState.message}</span>
                <button
                  type="button"
                  onClick={() => void handleCustomerSearch(searchState.id)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              </div>
            )}

            {selectedUser && (
              <div
                className="pointer-events-auto w-full rounded-2xl border border-[var(--border-default)] p-4"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-[var(--purple-primary)]/35"
                    style={{ backgroundColor: 'var(--purple-light)' }}
                  >
                    {selectedUser.avatar_url && !avatarFailed ? (
                      <img
                        src={selectedUser.avatar_url}
                        alt={selectedUser.full_name}
                        className="h-full w-full object-cover"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sm font-bold text-[var(--purple-primary)]">
                        {getInitials(selectedUser.full_name)}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                        {selectedUser.full_name}
                      </h3>
                      {selectedUser.is_verified && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--purple-primary)]" />
                      )}
                      <StatusBadge status={selectedUser.account_status} />
                    </div>
                    <div className="mt-1 flex items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
                      <span className="truncate">{selectedUser.user_id}</span>
                      <CopyIdButton value={selectedUser.user_id} />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={clearCustomerSearch}
                    aria-label="Close user panel"
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {searchState.kind === 'no_location' ? (
                  <div
                    className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--status-warning-bg)',
                      color: 'var(--status-warning)',
                    }}
                  >
                    <MapPinOff className="h-3.5 w-3.5 shrink-0" />
                    <span>User found, but location is unavailable.</span>
                  </div>
                ) : (
                  <div
                    className="mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                    style={{ backgroundColor: 'var(--purple-light)' }}
                  >
                    <div className="flex min-w-0 items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--purple-primary)]" />
                      <span className="truncate">
                        {selectedResult?.city || 'Unknown'}, {selectedResult?.state || 'Unknown'}
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0 text-[10.5px] font-semibold text-[var(--purple-primary)]">
                      ~{selectedResult?.cell_size_km ?? 2.2} km · {selectedResult?.cell_user_count ?? 1} user{Number(selectedResult?.cell_user_count ?? 1) === 1 ? '' : 's'}
                    </span>
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-[var(--text-muted)]">
                    Privacy-safe area · Exact GPS hidden
                  </span>
                  <Link
                    to={`/super-admin/users/${selectedUser.user_id}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[var(--purple-primary)] transition hover:opacity-80"
                    style={{ backgroundColor: 'var(--purple-light)' }}
                  >
                    Inspect Profile
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            )}

            {query.isFetching && !query.isLoading && (
              <div
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                <Loader2 className="h-3 w-3 animate-spin text-[var(--purple-primary)]" />
                Refreshing regions…
              </div>
            )}

            {query.isError && (
              <div
                className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger)',
                  color: 'var(--status-danger)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                Failed to load distribution.
                <button
                  type="button"
                  onClick={() => void query.refetch()}
                  className="cursor-pointer font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        )}

        {/* Right-side Floating Map Controls (aligned, theme-synced) */}
        {!showInitialSkeleton && (
          <div className="absolute right-4 top-4 z-20 flex flex-col gap-2">
            <div
              className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-default)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn({ duration: 220 })}
                title="Zoom in"
                aria-label="Zoom in"
                className="flex h-10 w-10 cursor-pointer items-center justify-center text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
              >
                <Plus className="h-4 w-4" />
              </button>
              <div className="h-px bg-[var(--border-default)]" />
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut({ duration: 220 })}
                title="Zoom out"
                aria-label="Zoom out"
                className="flex h-10 w-10 cursor-pointer items-center justify-center text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={fitToData}
              title="Recenter / Fit all regions"
              aria-label="Recenter map"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-[var(--border-default)] text-[var(--purple-primary)] transition hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <Crosshair className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowHeatmap((v) => !v)}
              title="Toggle heatmap layer"
              aria-label="Toggle heatmap"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border transition"
              style={{
                background: showHeatmap ? 'var(--purple-gradient)' : 'var(--bg-surface)',
                borderColor: showHeatmap ? 'var(--purple-primary)' : 'var(--border-default)',
                color: showHeatmap ? '#FFFFFF' : 'var(--text-primary)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <Flame className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
              aria-label="Toggle global light or dark theme"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-[var(--border-default)] text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        )}

        {/* Privacy pill (bottom-left) */}
        {!showInitialSkeleton && (
          <div
            className="pointer-events-none absolute bottom-4 left-4 z-10 rounded-full border border-[var(--border-default)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            Privacy-safe ~2.2 km spatial cells · Exact GPS never exposed
          </div>
        )}
      </div>

      {/* Redesigned Regional Distribution Bar Visualization (click any region to fly map) */}
      <RegionalDistributionCard
        title="Regional Distribution"
        subtitle="Click any region to focus the map on its approximate cluster"
        rows={cities.map((c) => ({
          city: c.city,
          state: c.state,
          country_code: c.country_code,
          user_count: c.user_count,
        }))}
        loading={query.isLoading}
        error={query.isError}
        onRetry={() => void query.refetch()}
        onSelectRegion={(row) => {
          const match = cities.find(
            (c) =>
              c.city === row.city &&
              (c.state === row.state || (row.state === 'Kerala' && c.state === 'Keralam')),
          );
          if (match && mapRef.current && loadedRef.current) {
            mapRef.current.flyTo({
              center: [match.center_lon, match.center_lat],
              zoom: 11.8,
              speed: 1.2,
            });
          }
        }}
      />
    </div>
  );
}
