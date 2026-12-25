import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '@/constants/env';

let supabaseInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!env.isSupabaseConfigured) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.',
    );
  }
  if (!supabaseInstance) {
    supabaseInstance = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'purple-super-admin-auth',
      },
    });
  }
  return supabaseInstance;
}

export async function getAccessToken(): Promise<string | null> {
  if (!env.isSupabaseConfigured) return null;
  try {
    const client = getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (error) return null;
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}
