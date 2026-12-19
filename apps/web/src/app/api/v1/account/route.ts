import { z } from 'zod';

import { deleteAccount } from '@/lib/account/delete-account';
import { failFromAction, formOf, ok, readBody, settleAction } from '@/lib/api/http';
import { API_LIMITS } from '@/lib/api/rate-limit';
import { userRoute } from '@/lib/api/route';

export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  password: z.string().min(1).max(200),
  confirm: z.string().max(20),
});

/** The same action as in the site settings: password, the typed word, then club and account. */
export const DELETE = userRoute(
  { name: 'delete-account', ...API_LIMITS.deleteAccount },
  async ({ request }) => {
    const body = await readBody(request, Body);
    if ('refusal' in body) return body.refusal;
    const result = await settleAction(() => deleteAccount({ error: null }, formOf(body.value)));
    if (result !== 'redirected') return failFromAction(result.error ?? 'Nie udało się.');
    return ok({ deleted: true });
  },
);
