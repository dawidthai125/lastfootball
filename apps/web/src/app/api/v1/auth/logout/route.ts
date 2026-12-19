import { fail, ok } from '@/lib/api/http';
import { userRoute, WRITE } from '@/lib/api/route';
import { createAuthClient } from '@/lib/supabase/auth-client';

export const dynamic = 'force-dynamic';

/** Ends this phone's session only. The browser and other devices stay signed in. */
export const POST = userRoute(WRITE, async ({ token }) => {
  const { error } = await createAuthClient().auth.admin.signOut(token, 'local');
  return error ? fail('unavailable') : ok({ signedOut: true });
});
