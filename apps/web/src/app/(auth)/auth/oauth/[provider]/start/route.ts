import { NextResponse } from 'next/server';

import { safeNextPath } from '@/lib/auth/safe-next';
import { failureUrl } from '@/lib/auth/social/finish';
import { newTrip, providerReady, providerUrl } from '@/lib/auth/social/providers';
import { keepNote } from '@/lib/auth/social/seal';
import { isSocialProvider, type SocialTarget } from '@/lib/auth/social/types';

export const dynamic = 'force-dynamic';

const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

/**
 * Starts sign-in with Apple or Google. `challenge` comes from the phone app only, `po=usuniecie`
 * asks for a fresh confirmation before the account is deleted.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  const { provider } = await params;
  const query = new URL(request.url).searchParams;
  const challenge = query.get('challenge');
  const target: SocialTarget = {
    purpose: query.get('po') === 'usuniecie' ? 'delete' : 'login',
    challenge: challenge && CHALLENGE.test(challenge) ? challenge : null,
    next: safeNextPath(query.get('next')),
  };
  // A broken challenge must not turn an app sign-in into one on the site.
  if (!isSocialProvider(provider) || !providerReady(provider) || (challenge && !target.challenge)) {
    return NextResponse.redirect(failureUrl(target, 'nieudane'), 303);
  }
  const trip = newTrip(provider, target);
  await keepNote('trip', trip);
  return NextResponse.redirect(providerUrl(trip), 303);
}
