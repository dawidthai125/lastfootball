import { z } from 'zod';

import { fail, ok, readBody } from '@/lib/api/http';
import { API_LIMITS, apiLimiter } from '@/lib/api/rate-limit';
import { publicRoute } from '@/lib/api/route';
import { sessionView } from '@/lib/api/view';
import { refreshSession } from '@/lib/supabase/auth-client';

export const dynamic = 'force-dynamic';

const Body = z.strictObject({ refreshToken: z.string().min(8).max(2048) });

export const POST = publicRoute(async ({ request, ip }) => {
  const wait = apiLimiter.take(`refresh:${ip}`, API_LIMITS.refresh);
  if (wait) return fail('rate_limited', undefined, wait);
  const body = await readBody(request, Body);
  if ('refusal' in body) return body.refusal;

  const answer = await refreshSession(body.value.refreshToken);
  // 401 makes the app forget its session, so only a real refusal may answer it.
  if (answer === 'refused') return fail('unauthorized');
  if (answer === 'busy') return fail('rate_limited');
  if (answer === 'unavailable') return fail('unavailable');
  return ok({ session: sessionView(answer) });
});
