/** Server only. The last step of every Apple or Google trip. */

import { issueHandoff, openSession } from '@/lib/auth/social/accounts';
import { siteOrigin } from '@/lib/auth/social/providers';
import type { SocialError, SocialTarget } from '@/lib/auth/social/types';
import { getPostAuthPath, sanitizeNextPath } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

/** The address the phone app waits for (`scheme` in apps/mobile/app.json). */
const APP_RETURN = 'lastfootball://auth';

/** The part of the page with the deletion, so the player comes back to it. */
export const DELETE_ANCHOR = 'usuniecie-konta';
export const DELETE_COOKIE = 'lf_delete';
export const DELETE_COOKIE_SECONDS = 600;

function deletePage(target: SocialTarget, query: string): string {
  const path = target.next === '/welcome' ? '/welcome' : '/settings';
  return `${siteOrigin()}${path}${query}#${DELETE_ANCHOR}`;
}

export function failureUrl(target: SocialTarget | null, error: SocialError): string {
  if (target?.challenge) return `${APP_RETURN}?error=${error}`;
  if (target?.purpose === 'delete') return deletePage(target, `?error=${error}`);
  return `${siteOrigin()}/login?error=${error}`;
}

/** Opens the session here, or hands a one-time code over to the app. Null when it failed. */
export async function finishLogin(userId: string, target: SocialTarget): Promise<string | null> {
  if (target.challenge) {
    return `${APP_RETURN}?code=${await issueHandoff(userId, 'login', target.challenge)}`;
  }
  if (!(await openSession(await createClient(), userId))) return null;
  const step = await getPostAuthPath(userId);
  const path = step === '/hub' ? sanitizeNextPath(target.next, step) : step;
  return `${siteOrigin()}${path}`;
}

export async function finishDeleteCheck(
  userId: string,
  target: SocialTarget,
): Promise<{ url: string; cookie: string | null }> {
  const code = await issueHandoff(userId, 'delete', target.challenge);
  if (target.challenge) return { url: `${APP_RETURN}?code=${code}`, cookie: null };
  return { url: deletePage(target, ''), cookie: code };
}
