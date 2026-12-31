import { z } from 'zod';

import { deleteAccount } from '@/lib/account/delete-account';
import { removeAccount } from '@/lib/account/remove-account';
import { fail, failFromAction, formOf, ok, readBody, settleAction } from '@/lib/api/http';
import { API_LIMITS } from '@/lib/api/rate-limit';
import { userRoute } from '@/lib/api/route';
import { spendHandoff } from '@/lib/auth/social/accounts';

export const dynamic = 'force-dynamic';

const Body = z.union([
  z.strictObject({ password: z.string().min(1).max(200), confirm: z.string().max(20) }),
  z.strictObject({
    code: z.string().min(1).max(100),
    verifier: z.string().min(43).max(128),
    confirm: z.string().max(20),
  }),
]);

/**
 * The same steps as in the site settings: the typed word, then the password or a fresh sign-in
 * with Apple or Google, then club and account.
 */
export const DELETE = userRoute(
  { name: 'delete-account', ...API_LIMITS.deleteAccount },
  async ({ request, user }) => {
    const body = await readBody(request, Body);
    if ('refusal' in body) return body.refusal;
    if ('password' in body.value) {
      const form = formOf(body.value);
      const result = await settleAction(() => deleteAccount({ error: null }, form));
      if (result !== 'redirected') return failFromAction(result.error ?? 'Nie udało się.');
      return ok({ deleted: true });
    }
    const { code, verifier, confirm } = body.value;
    if (confirm.trim().toUpperCase() !== 'USUŃ') {
      return fail('rejected', 'Wpisz słowo USUŃ, żeby potwierdzić.');
    }
    if ((await spendHandoff(code, 'delete', verifier)) !== user.id) {
      return fail('rejected', 'Potwierdzenie wygasło albo dotyczy innego konta.');
    }
    const failed = await removeAccount(user.id);
    return failed ? fail('rejected', failed) : ok({ deleted: true });
  },
);
