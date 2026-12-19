import { createHash } from 'node:crypto';

import { z } from 'zod';

import { fail, ok, readBody } from '@/lib/api/http';
import { API_LIMITS, apiLimiter } from '@/lib/api/rate-limit';
import { publicRoute } from '@/lib/api/route';
import { sessionView } from '@/lib/api/view';
import { mapAuthError } from '@/lib/auth/auth-errors';
import { createAuthClient } from '@/lib/supabase/auth-client';

export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  email: z.string().trim().min(3).max(320),
  password: z.string().min(1).max(200),
});

export const POST = publicRoute(async ({ request, ip }) => {
  const body = await readBody(request, Body);
  if ('refusal' in body) return body.refusal;
  const { email, password } = body.value;

  const account = createHash('sha256').update(email.toLowerCase()).digest('hex');
  const wait =
    apiLimiter.take(`login:${ip}`, API_LIMITS.login) ??
    apiLimiter.take(`login:${ip}:${account}`, API_LIMITS.loginPair) ??
    apiLimiter.take(`login-account:${account}`, API_LIMITS.loginAccount);
  if (wait) return fail('rate_limited', undefined, wait);

  const { data, error } = await createAuthClient().auth.signInWithPassword({ email, password });
  if (error && (!error.status || error.status >= 500)) return fail('unavailable');
  if (error?.status === 429) return fail('rate_limited');
  if (error || !data.session) {
    return fail('unauthorized', mapAuthError(error?.message ?? 'login_failed'));
  }
  return ok({ session: sessionView(data.session) });
});
