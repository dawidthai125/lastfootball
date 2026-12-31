import { z } from 'zod';

import { fail, ok, readBody } from '@/lib/api/http';
import { publicRoute } from '@/lib/api/route';
import { sessionView } from '@/lib/api/view';
import { openSession, spendHandoff } from '@/lib/auth/social/accounts';
import { createAuthClient } from '@/lib/supabase/auth-client';

export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  code: z.string().min(1).max(100),
  verifier: z.string().min(43).max(128),
});

/** The phone app turns the one-time code from the browser into its session. */
export const POST = publicRoute(async ({ request }) => {
  const body = await readBody(request, Body);
  if ('refusal' in body) return body.refusal;
  const userId = await spendHandoff(body.value.code, 'login', body.value.verifier);
  if (!userId) return fail('unauthorized', 'Logowanie wygasło. Spróbuj ponownie.');
  const session = await openSession(createAuthClient(), userId);
  return session ? ok({ session: sessionView(session) }) : fail('unavailable');
});
