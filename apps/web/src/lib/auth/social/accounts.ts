/** Server only. Game accounts behind Apple and Google sign-in. */

import { createHash, randomBytes } from 'node:crypto';

import type { Session, SupabaseClient } from '@supabase/supabase-js';

import { deadlineFrom } from '@/lib/auth/email-confirm-policy';
import { grantEmailConfirmBonus, issueConfirmLink } from '@/lib/auth/email-confirm';
import { emailHash, isProvenEmail } from '@/lib/auth/email-proof';
import { challengeOf } from '@/lib/auth/social/providers';
import {
  isSocialProvider,
  type SocialProfile,
  type SocialProvider,
  type SocialPurpose,
} from '@/lib/auth/social/types';
import { createAdminClient, tryAdminClient } from '@/lib/supabase/admin';

type Found = {
  readonly user_id: string;
  readonly linked: boolean;
  readonly email: string | null;
  readonly proof: string | null;
};

/** The new tables are not in the generated types, so they go through an untyped client. */
const db = () => createAdminClient() as unknown as SupabaseClient;

export type AccountMatch =
  /** Known id, or the same proven e-mail: open the session. */
  | { readonly kind: 'open'; readonly userId: string; readonly linked: boolean }
  /** The address belongs to an account whose owner never proved it: the password decides. */
  | { readonly kind: 'ask_password'; readonly userId: string; readonly email: string }
  | { readonly kind: 'new'; readonly email: string }
  | { readonly kind: 'no_email' };

/**
 * An account can be opened with any address, so an equal e-mail alone proves nothing: somebody
 * else could have taken the address first and would share the account.
 */
export async function matchAccount(profile: SocialProfile): Promise<AccountMatch> {
  const { data, error } = await db().rpc('find_social_account', {
    p_provider: profile.provider,
    p_subject: profile.subject,
    p_email: profile.email ?? '',
  });
  if (error) throw new Error('find_social_account failed');
  const found = (data as Found[])[0];
  if (found?.linked) return { kind: 'open', userId: found.user_id, linked: true };
  if (!profile.email) return { kind: 'no_email' };
  if (!found?.email) return { kind: 'new', email: profile.email };
  if (profile.emailTrusted && isProvenEmail(found.proof, found.email)) {
    return { kind: 'open', userId: found.user_id, linked: false };
  }
  return { kind: 'ask_password', userId: found.user_id, email: found.email };
}

/** False when the game account already has another Apple or Google id. */
export async function linkIdentity(userId: string, profile: SocialProfile): Promise<boolean> {
  const { error } = await db().from('manager_identities').insert({
    provider: profile.provider,
    subject: profile.subject,
    user_id: userId,
    refresh_token: profile.refreshToken,
  });
  if (error && error.code !== '23505') throw new Error('manager_identities insert failed');
  return !error;
}

/** Each sign-in brings a new Apple token. The last one is enough to withdraw the access. */
export async function keepRefreshToken(profile: SocialProfile): Promise<void> {
  if (!profile.refreshToken) return;
  await db()
    .from('manager_identities')
    .update({ refresh_token: profile.refreshToken })
    .eq('provider', profile.provider)
    .eq('subject', profile.subject);
}

/** Our own letter with a link is needed only when the provider does not vouch for the address. */
export async function settleEmail(userId: string, email: string, trusted: boolean): Promise<void> {
  if (!trusted) {
    await issueConfirmLink(userId, email);
    return;
  }
  const now = Date.now();
  const table = () => db().from('manager_email_status');
  await table().upsert(
    { user_id: userId, deadline_at: deadlineFrom(now) },
    { onConflict: 'user_id', ignoreDuplicates: true },
  );
  await table()
    .update({ confirmed_at: new Date(now).toISOString(), token_hash: null, token_expires_at: null })
    .eq('user_id', userId)
    .is('confirmed_at', null);
  await table()
    .update({ confirmed_email_hash: emailHash(email) })
    .eq('user_id', userId);
  // Pays once, and only when there is a club. Without one the club wizard pays.
  await grantEmailConfirmBonus(userId);
}

/** The account gets a random password nobody knows. The player can set one by e-mail. */
export async function createSocialAccount(
  profile: SocialProfile & { readonly email: string },
): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: profile.email,
    password: randomBytes(36).toString('base64url'),
    email_confirm: true,
  });
  if (error || !data.user) return null;
  const userId = data.user.id;
  const linked = await linkIdentity(userId, profile).catch(() => false);
  if (!linked) {
    await admin.auth.admin.deleteUser(userId);
    return null;
  }
  await settleEmail(userId, profile.email, profile.emailTrusted);
  return userId;
}

/** Opens a session on the given client without a password and without a letter. */
export async function openSession(
  client: Pick<SupabaseClient, 'auth'>,
  userId: string,
): Promise<Session | null> {
  const admin = createAdminClient();
  const { data: account } = await admin.auth.admin.getUserById(userId);
  const email = account.user?.email;
  if (!email) return null;
  const { data: link, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  // The link must be for this very account: never create or open another one.
  if (error || link.user?.id !== userId) return null;
  const { data } = await client.auth.verifyOtp({
    type: 'magiclink',
    token_hash: link.properties.hashed_token,
  });
  return data.session?.user.id === userId ? data.session : null;
}

const HANDOFF_SECONDS: Record<SocialPurpose, number> = { login: 120, delete: 600 };
const CODE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const hashOf = (code: string) => createHash('sha256').update(code).digest('hex');

export async function issueHandoff(
  userId: string,
  purpose: SocialPurpose,
  challenge: string | null,
): Promise<string> {
  const code = randomBytes(32).toString('base64url');
  const { error } = await db()
    .from('sign_in_handoffs')
    .insert({
      code_hash: hashOf(code),
      user_id: userId,
      purpose,
      challenge,
      expires_at: new Date(Date.now() + HANDOFF_SECONDS[purpose] * 1000).toISOString(),
    });
  if (error) throw new Error('sign_in_handoffs insert failed');
  return code;
}

/** Spends the code, also when it does not fit. The app adds the verifier it kept to itself. */
export async function spendHandoff(
  code: string,
  purpose: SocialPurpose,
  verifier: string | null,
): Promise<string | null> {
  if (!CODE_PATTERN.test(code)) return null;
  const { data, error } = await db()
    .from('sign_in_handoffs')
    .delete()
    .eq('code_hash', hashOf(code))
    .eq('purpose', purpose)
    .gt('expires_at', new Date().toISOString())
    .select('user_id, challenge');
  const row = (data as { user_id: string; challenge: string | null }[] | null)?.[0];
  if (error || !row) return null;
  const expected = verifier === null ? null : challengeOf(verifier);
  return row.challenge === expected ? row.user_id : null;
}

/** Empty when it cannot be read: the page then offers only the password. */
export async function linkedProviders(userId: string): Promise<SocialProvider[]> {
  if (!tryAdminClient()) return [];
  const { data } = await db().from('manager_identities').select('provider').eq('user_id', userId);
  return ((data ?? []) as { provider: string }[])
    .map((row) => row.provider)
    .filter(isSocialProvider);
}

export async function appleRefreshToken(userId: string): Promise<string | null> {
  const { data } = await db()
    .from('manager_identities')
    .select('refresh_token')
    .eq('user_id', userId)
    .eq('provider', 'apple')
    .maybeSingle();
  return (data as { refresh_token: string | null } | null)?.refresh_token ?? null;
}
