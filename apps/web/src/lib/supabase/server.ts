import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient as createPlainClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

import { env } from '@/config/env';
import { currentApiSession, type ApiSession } from '@/lib/api/session';
import type { Database } from '@/types/database';

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

type SiteClient = ReturnType<typeof createServerClient<Database>>;

/** The app signs in with a token, never with cookies. The database rules see the same user. */
function createTokenClient(url: string, anonKey: string, session: ApiSession): SiteClient {
  const client = createPlainClient<Database>(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${session.accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const getUser = client.auth.getUser.bind(client.auth);
  client.auth.getUser = (jwt?: string) =>
    jwt ? getUser(jwt) : (session.user ??= getUser(session.accessToken));
  return client as unknown as SiteClient;
}

export async function createClient() {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    );
  }

  const api = currentApiSession();
  if (api) return createTokenClient(env.supabaseUrl, env.supabaseAnonKey, api);

  const cookieStore = await cookies();

  return createServerClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component — middleware will refresh sessions.
        }
      },
    },
  });
}
