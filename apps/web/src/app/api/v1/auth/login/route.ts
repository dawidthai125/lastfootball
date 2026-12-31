import { z } from 'zod';

import { fail, ok, readBody } from '@/lib/api/http';
import { publicRoute } from '@/lib/api/route';
import { sessionView } from '@/lib/api/view';
import { mapAuthError } from '@/lib/auth/auth-errors';
import { settleLoginSlot, takeLoginSlot } from '@/lib/auth/login-throttle';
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

  const slot = await takeLoginSlot(email, ip);
  if (slot.wait !== null) return fail('rate_limited', undefined, slot.wait);

  const { data, error } = await createAuthClient().auth.signInWithPassword({ email, password });
  await settleLoginSlot(slot, error);
  if (error && (!error.status || error.status >= 500)) return fail('unavailable');
  if (error?.status === 429) return fail('rate_limited');
  if (error || !data.session) {
    return fail('unauthorized', mapAuthError(error?.message ?? 'login_failed'));
  }
  return ok({ session: sessionView(data.session) });
});
