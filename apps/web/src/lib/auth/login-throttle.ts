/** Server only. One count of sign-in attempts for the site and the phone app. */

import { createHash, randomUUID } from 'node:crypto';

import type { AuthError } from '@supabase/supabase-js';

import { API_LIMITS, apiLimiter } from '@/lib/api/rate-limit';
import { tryAdminClient } from '@/lib/supabase/admin';

const TIMEOUT_MS = 3_000;

export type LoginSlot =
  | { readonly wait: number }
  | { readonly wait: null; readonly id: string | null; readonly account: string };

function bucket(kind: string, value: string): string {
  return createHash('sha256').update(`lf-login-${kind}:${value}`).digest('hex').slice(0, 32);
}

/** Same letters as the auth server sees: it also reads the dotted capital I as a plain i. */
function accountBucket(email: string): string {
  return bucket('account', email.trim().replaceAll('\u0130', 'i').toLowerCase());
}

function report(step: string, code: string | undefined): void {
  console.error('login throttle failed', { step, code: code || 'unknown' });
}

/** The count in this process, for the time when the shared one does not answer. */
function localWait(account: string, ip: string): number | null {
  return (
    apiLimiter.take(`login:${ip}`, API_LIMITS.loginAddress) ??
    apiLimiter.take(`login:${ip}:${account}`, API_LIMITS.loginPair) ??
    apiLimiter.take(`login-account:${account}`, API_LIMITS.loginAccount)
  );
}

/** Call before the password is checked. It never learns whether the account exists. */
export async function takeLoginSlot(email: string, ip: string): Promise<LoginSlot> {
  const account = accountBucket(email);
  try {
    const admin = tryAdminClient();
    if (admin) {
      const { data, error } = await admin
        .rpc(
          'take_login_slot' as never,
          {
            p_account: account,
            // Without an address there is nothing to count together.
            p_ip: ip === 'unknown' ? `once-${randomUUID()}` : bucket('ip', ip),
            p_pair_limit: API_LIMITS.loginPair.limit,
            p_account_limit: API_LIMITS.loginAccount.limit,
            p_ip_limit: API_LIMITS.loginAddress.limit,
            p_window_seconds: API_LIMITS.loginPair.windowMs / 1000,
          } as never,
        )
        .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
      const answer = data as { id?: unknown; wait?: unknown } | null;
      if (!error && typeof answer?.wait === 'number') return { wait: answer.wait };
      if (!error && typeof answer?.id === 'string') return { wait: null, id: answer.id, account };
      report('take', error?.code);
    }
  } catch (error) {
    report('take', error instanceof Error ? error.name : undefined);
  }
  const wait = localWait(account, ip);
  return wait ? { wait } : { wait: null, id: null, account };
}

/** Call with the answer of the auth server. A wrong password stays counted. */
export async function settleLoginSlot(slot: LoginSlot, error: AuthError | null): Promise<void> {
  if (slot.wait !== null || !slot.id) return;
  const unchecked = error && (!error.status || error.status >= 500 || error.status === 429);
  if (error && !unchecked) return;
  try {
    const answer = await tryAdminClient()
      ?.rpc(
        'release_login_slot' as never,
        { p_id: slot.id, p_account: error ? null : slot.account } as never,
      )
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (answer?.error) report('release', answer.error.code);
  } catch (failure) {
    report('release', failure instanceof Error ? failure.name : undefined);
  }
}

export function loginWaitMessage(seconds: number): string {
  return `Zbyt wiele prób logowania. Spróbuj ponownie za ${Math.ceil(seconds / 60)} min.`;
}
