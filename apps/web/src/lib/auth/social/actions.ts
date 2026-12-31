'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { mapAuthError } from '@/lib/auth/auth-errors';
import { consentError } from '@/lib/auth/consent';
import { loginWaitMessage, settleLoginSlot, takeLoginSlot } from '@/lib/auth/login-throttle';
import { clientIpFromHeaders, signupBlockMessage } from '@/lib/auth/signup-gate';
import { takeSignupSlot } from '@/lib/auth/signup-throttle';
import {
  createSocialAccount,
  linkIdentity,
  matchAccount,
  settleEmail,
} from '@/lib/auth/social/accounts';
import { finishLogin } from '@/lib/auth/social/finish';
import { dropNote, readNote, type Pending } from '@/lib/auth/social/seal';
import { SOCIAL_ERRORS } from '@/lib/auth/social/types';
import { createAuthClient } from '@/lib/supabase/auth-client';

/** `appUrl`: the page itself opens it, because a server redirect cannot start the phone app. */
export type FinishState = { readonly error: string | null; readonly appUrl: string | null };

const refuse = (error: string): FinishState => ({ error, appUrl: null });

async function complete(userId: string, pending: Pending): Promise<FinishState> {
  const url = await finishLogin(userId, pending);
  if (!url) return refuse(SOCIAL_ERRORS.nieudane);
  // The note stays for the app: a changed cookie would reload the page and lose the way back.
  if (pending.challenge) return { error: null, appUrl: url };
  await dropNote('pending');
  redirect(new URL(url).pathname + new URL(url).search);
}

/** A new player: the account starts only after the age and the terms are accepted. */
export async function finishSocialSignup(
  _prev: FinishState,
  formData: FormData,
): Promise<FinishState> {
  const pending = await readNote('pending');
  if (!pending || pending.existing) return refuse(SOCIAL_ERRORS.wygaslo);
  const refused = consentError(formData);
  if (refused) return refuse(refused);

  const { profile } = pending;
  if (!profile.email) return refuse(SOCIAL_ERRORS['bez-emaila']);
  // Sent twice: the first answer already made the account.
  const match = await matchAccount(profile);
  if (match.kind === 'open' && match.linked) return complete(match.userId, pending);
  if (match.kind !== 'new')
    return refuse('Konto z tym adresem już istnieje. Zaloguj się ponownie.');

  const block = await takeSignupSlot(clientIpFromHeaders(await headers()));
  if (block) return refuse(signupBlockMessage(block));
  const userId = await createSocialAccount({ ...profile, email: profile.email });
  if (!userId) return refuse('Nie udało się założyć konta. Spróbuj ponownie.');
  return complete(userId, pending);
}

/** The address has an account that never proved it: the password shows whose it is. Once. */
export async function linkWithPassword(
  _prev: FinishState,
  formData: FormData,
): Promise<FinishState> {
  const pending = await readNote('pending');
  if (!pending?.existing) return refuse(SOCIAL_ERRORS.wygaslo);
  const password = String(formData.get('password') ?? '');
  if (!password) return refuse('Podaj hasło.');
  const { userId, email } = pending.existing;
  // Sent twice: the first answer already joined them.
  const match = await matchAccount(pending.profile);
  if (match.kind === 'open' && match.linked && match.userId === userId) {
    return complete(userId, pending);
  }

  const slot = await takeLoginSlot(email, clientIpFromHeaders(await headers()));
  if (slot.wait !== null) return refuse(loginWaitMessage(slot.wait));
  const check = createAuthClient();
  const { data, error } = await check.auth.signInWithPassword({ email, password });
  await settleLoginSlot(slot, error);
  if (error || data.user?.id !== userId) {
    return refuse(mapAuthError(error?.message ?? 'login_failed'));
  }
  await check.auth.signOut({ scope: 'local' }).catch(() => undefined);

  if (!(await linkIdentity(userId, pending.profile))) return refuse(SOCIAL_ERRORS['inne-konto']);
  await settleEmail(userId, email, pending.profile.emailTrusted);
  return complete(userId, pending);
}
