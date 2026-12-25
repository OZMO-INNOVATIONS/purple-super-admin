const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawSupabaseAnonKey = (
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  ''
).trim();
const rawTimeout = Number(import.meta.env.VITE_API_TIMEOUT_MS ?? 15000);

export const env = {
  apiBaseUrl: rawApiBaseUrl.replace(/\/+$/, ''),
  supabaseUrl: rawSupabaseUrl.replace(/\/+$/, ''),
  supabaseAnonKey: rawSupabaseAnonKey,
  apiTimeoutMs: Number.isFinite(rawTimeout) && rawTimeout >= 1000 ? rawTimeout : 15000,
  appEnv: (import.meta.env.VITE_APP_ENV as string | undefined)?.trim() || 'development',
  isSupabaseConfigured: Boolean(rawSupabaseUrl && rawSupabaseAnonKey),
  isApiConfigured: Boolean(rawApiBaseUrl),
} as const;
