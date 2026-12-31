import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { env } from '@/config/env';
import { keepRefreshToken, linkIdentity, matchAccount } from '@/lib/auth/social/accounts';
import {
  DELETE_COOKIE,
  DELETE_COOKIE_SECONDS,
  failureUrl,
  finishDeleteCheck,
  finishLogin,
} from '@/lib/auth/social/finish';
import { providerReady, readProfile, siteOrigin } from '@/lib/auth/social/providers';
import { dropNote, keepNote, readNote, type Trip } from '@/lib/auth/social/seal';
import type { SocialError } from '@/lib/auth/social/types';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ provider: string }> };
type Answer = { get(name: string): unknown };

const go = (url: string) => NextResponse.redirect(url, 303);

async function finish(trip: Trip, code: string): Promise<string | SocialError> {
  const profile = await readProfile(trip, code);
  if (!profile) return 'nieudane';
  const match = await matchAccount(profile);

  if (trip.purpose === 'delete') {
    if (match.kind !== 'open' || !match.linked) return 'niepolaczone';
    await keepRefreshToken(profile);
    const { url, cookie } = await finishDeleteCheck(match.userId, trip);
    if (cookie) {
      (await cookies()).set(DELETE_COOKIE, cookie, {
        path: '/',
        httpOnly: true,
        secure: env.isProduction,
        sameSite: 'lax',
        maxAge: DELETE_COOKIE_SECONDS,
      });
    }
    return url;
  }

  if (match.kind === 'no_email') return 'bez-emaila';
  if (match.kind === 'open') {
    if (match.linked) await keepRefreshToken(profile);
    else if (!(await linkIdentity(match.userId, profile))) return 'inne-konto';
    return (await finishLogin(match.userId, trip)) ?? 'nieudane';
  }
  await keepNote('pending', {
    purpose: trip.purpose,
    challenge: trip.challenge,
    next: trip.next,
    profile,
    existing: match.kind === 'ask_password' ? { userId: match.userId, email: match.email } : null,
  });
  return `${siteOrigin()}/auth/oauth/dokoncz`;
}

async function answer(provider: string, fields: Answer): Promise<NextResponse> {
  const trip = await readNote('trip');
  await dropNote('trip');
  if (!trip) return go(failureUrl(null, 'wygaslo'));
  const code = fields.get('code');
  if (trip.provider !== provider || !providerReady(trip.provider)) {
    return go(failureUrl(trip, 'nieudane'));
  }
  if (fields.get('state') !== trip.state) return go(failureUrl(trip, 'nieudane'));
  if (typeof code !== 'string' || !code) return go(failureUrl(trip, 'przerwane'));
  try {
    const result = await finish(trip, code);
    return go(result.includes('://') ? result : failureUrl(trip, result as SocialError));
  } catch (error) {
    console.error('social sign-in: failed', {
      provider,
      error: error instanceof Error ? error.message : 'unknown',
    });
    return go(failureUrl(trip, 'nieudane'));
  }
}

/** Google. */
export async function GET(request: Request, { params }: Context): Promise<NextResponse> {
  const { provider } = await params;
  if (provider !== 'google') return go(failureUrl(null, 'nieudane'));
  return answer(provider, new URL(request.url).searchParams);
}

/** Apple sends a form from its own page. */
export async function POST(request: Request, { params }: Context): Promise<NextResponse> {
  const { provider } = await params;
  if (provider !== 'apple') return go(failureUrl(null, 'nieudane'));
  const form = await request.formData().catch(() => null);
  if (!form) return go(failureUrl(null, 'nieudane'));
  return answer(provider, form);
}
