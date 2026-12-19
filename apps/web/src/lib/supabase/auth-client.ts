import { createClient, type Session } from '@supabase/supabase-js';

import { env } from '@/config/env';

/** Server only. Signs in or refreshes for the app and keeps nothing: the phone holds the session. */
export function createAuthClient() {
  if (!env.supabaseUrl || !env.supabaseAnonKey) throw new Error('Supabase is not configured.');
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * One refresh without the library, which repeats a failed call for up to half a minute. The phone
 * decides when to try again.
 */
export async function refreshSession(
  refreshToken: string,
): Promise<Session | 'refused' | 'busy' | 'unavailable'> {
  if (!env.supabaseUrl || !env.supabaseAnonKey) return 'unavailable';
  try {
    const response = await fetch(`${env.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: env.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429) return 'busy';
    if (response.status >= 500) return 'unavailable';
    if (!response.ok) return 'refused';
    const session = (await response.json()) as Partial<Session>;
    return session.access_token && session.refresh_token ? (session as Session) : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
