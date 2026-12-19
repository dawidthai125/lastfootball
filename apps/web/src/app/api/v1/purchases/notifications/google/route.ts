import { z } from 'zod';

import { env } from '@/config/env';
import { bearerToken, fail, ok, readBody } from '@/lib/api/http';
import { publicRoute } from '@/lib/api/route';
import { googlePurchaseToken, isGooglePush, readGooglePurchase } from '@/lib/shop/google';
import { updatePurchaseStatus } from '@/lib/shop/purchases';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 64_000;

/** Google Play messages through Pub/Sub. Anything but 2xx makes Google send it again. */
export const POST = publicRoute(async ({ request }) => {
  if (!env.googleStore) return fail('shop_off');
  const token = bearerToken(request.headers);
  const genuine = token ? await isGooglePush(token) : false;
  if (genuine === 'unavailable') return fail('unavailable');
  if (!genuine) return fail('unauthorized');

  const body = await readBody(request, z.unknown(), MAX_BYTES);
  if ('refusal' in body) return body.refusal;
  const purchaseToken = googlePurchaseToken(body.value);
  if (!purchaseToken) return ok({ done: true });

  // The message only says where to look. The current state comes from the store.
  const { purchase } = await readGooglePurchase(purchaseToken);
  if (purchase === 'unavailable') return fail('unavailable');
  if (purchase === 'invalid' || purchase.status === 'pending') return ok({ done: true });
  return (await updatePurchaseStatus(purchase)) ? ok({ done: true }) : fail('unavailable');
});
