import { z } from 'zod';

import { env } from '@/config/env';
import { fail, ok, readBody } from '@/lib/api/http';
import { publicRoute } from '@/lib/api/route';
import { readAppleNotification } from '@/lib/shop/apple';
import { updatePurchaseStatus } from '@/lib/shop/purchases';

export const dynamic = 'force-dynamic';

const Body = z.object({ signedPayload: z.string().min(20) });
const MAX_BYTES = 64_000;

/** App Store Server Notifications V2. Anything but 200 makes Apple send it again. */
export const POST = publicRoute(async ({ request }) => {
  if (!env.appleStore) return fail('shop_off');
  const body = await readBody(request, Body, MAX_BYTES);
  if ('refusal' in body) return body.refusal;
  const purchase = await readAppleNotification(body.value.signedPayload);
  if (purchase === 'invalid') return fail('unauthorized');
  if (purchase === 'unavailable') return fail('unavailable');
  if (purchase === 'ignored' || purchase.status === 'pending') return ok({ done: true });
  return (await updatePurchaseStatus(purchase)) ? ok({ done: true }) : fail('unavailable');
});
