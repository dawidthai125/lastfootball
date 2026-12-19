import { z } from 'zod';

import { env } from '@/config/env';
import { fail, ok, readBody } from '@/lib/api/http';
import { userRoute, WRITE } from '@/lib/api/route';
import { readAppleTransaction } from '@/lib/shop/apple';
import { findProduct } from '@/lib/shop/catalog';
import { acknowledgeGoogle, readGooglePurchase } from '@/lib/shop/google';
import { recordPurchase } from '@/lib/shop/purchases';

export const dynamic = 'force-dynamic';

const Body = z.discriminatedUnion('store', [
  z.strictObject({ store: z.literal('apple'), transaction: z.string().min(20).max(15_000) }),
  z.strictObject({ store: z.literal('google'), purchaseToken: z.string().min(10).max(2048) }),
]);

/** Used after a purchase and by "restore purchases". The phone's word is never enough. */
export const POST = userRoute(WRITE, async ({ request, user }) => {
  const body = await readBody(request, Body);
  if ('refusal' in body) return body.refusal;
  const proof = body.value;
  if (!(proof.store === 'apple' ? env.appleStore : env.googleStore)) return fail('shop_off');

  const google = proof.store === 'google' ? await readGooglePurchase(proof.purchaseToken) : null;
  const purchase =
    google?.purchase ??
    (proof.store === 'apple' ? await readAppleTransaction(proof.transaction) : 'invalid');

  if (purchase === 'unavailable') return fail('unavailable');
  if (purchase === 'invalid' || !findProduct(purchase.productId)) {
    return fail('rejected', 'Sklep nie potwierdził tego zakupu.');
  }
  if (purchase.status === 'pending') {
    return fail('conflict', 'Płatność jeszcze trwa. Produkt pojawi się po jej zakończeniu.');
  }

  const recorded = await recordPurchase(user.id, purchase);
  if (recorded === 'unavailable') return fail('unavailable');
  if (recorded === 'other_account') {
    return fail('rejected', 'Ten zakup należy do innego konta Last Football.');
  }
  if (recorded === 'refunded') return fail('rejected', 'Ten zakup został zwrócony.');

  // First the product, then the receipt to Google. If this fails, the next check repeats it.
  if (google && !google.acknowledged) await acknowledgeGoogle(purchase.productId, purchase.key);
  return ok({ productId: purchase.productId, owned: true });
});
