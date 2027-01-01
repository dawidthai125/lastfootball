import type { User } from '@supabase/supabase-js';
import type { NextResponse } from 'next/server';

import { env } from '@/config/env';
import { bearerToken, fail } from '@/lib/api/http';
import { API_LIMITS, apiLimiter, type RateRule } from '@/lib/api/rate-limit';
import { runWithApiSession } from '@/lib/api/session';
import { clientIpFromHeaders } from '@/lib/auth/signup-gate';
import { getManagerClub } from '@/lib/club/get-manager-club';
import type { ClubDto } from '@/lib/club/types';
import { createClient } from '@/lib/supabase/server';

type Params = Record<string, string>;
type Context = { params: Promise<Params> };
type Route = (request: Request, context: Context) => Promise<NextResponse>;

export type PublicCall = { readonly request: Request; readonly ip: string };
export type UserCall = PublicCall & {
  readonly user: User;
  readonly token: string;
  readonly params: Params;
};
export type ClubCall = UserCall & { readonly club: ClubDto };

async function guarded(
  request: Request,
  work: (ip: string) => Promise<NextResponse>,
): Promise<NextResponse> {
  if (!env.isSupabaseConfigured) return fail('unavailable');
  const ip = clientIpFromHeaders(request.headers);
  const wait = apiLimiter.take(`ip:${ip}`, API_LIMITS.address);
  if (wait) return fail('rate_limited', undefined, wait);
  try {
    return await work(ip);
  } catch (error) {
    // The name only: a message could carry player data.
    console.error('api/v1 failed', {
      path: new URL(request.url).pathname,
      error: error instanceof Error ? error.name : 'unknown',
    });
    return fail('server_error');
  }
}

/** No account needed: sign-in and session refresh. */
export function publicRoute(work: (call: PublicCall) => Promise<NextResponse>): Route {
  return (request) => guarded(request, (ip) => work({ request, ip }));
}

/**
 * Only a Bearer token counts. Cookies are never read here, so another page cannot act for a
 * player who is signed in to the site.
 */
export function userRoute(
  rule: RateRule & { readonly name: string },
  work: (call: UserCall) => Promise<NextResponse>,
): Route {
  return (request, context) =>
    guarded(request, async (ip) => {
      const token = bearerToken(request.headers);
      if (!token) return fail('unauthorized');
      return runWithApiSession(token, async () => {
        const supabase = await createClient();
        const { data, error } = await supabase.auth.getUser();
        // An auth server that is down must not sign the player out of the app.
        if (error && (!error.status || error.status >= 500)) return fail('unavailable');
        if (error || !data.user) return fail('unauthorized');
        const wait = apiLimiter.take(`${rule.name}:${data.user.id}`, rule);
        if (wait) return fail('rate_limited', undefined, wait);
        return work({ request, ip, token, user: data.user, params: await context.params });
      });
    });
}

/** The club always comes from the signed-in owner. No endpoint takes a club id. */
export function clubRoute(
  rule: RateRule & { readonly name: string },
  work: (call: ClubCall) => Promise<NextResponse>,
  options: { readonly beforeFirstMatch?: boolean } = {},
): Route {
  return userRoute(rule, async (call) => {
    const club = await getManagerClub();
    if (!club) return fail('no_club');
    if (!club.firstMatchCompletedAt && !options.beforeFirstMatch) return fail('first_match');
    return work({ ...call, club });
  });
}

export const READ = { name: 'read', ...API_LIMITS.read };
export const WRITE = { name: 'write', ...API_LIMITS.write };
export const LIVE = { name: 'live', ...API_LIMITS.live };
