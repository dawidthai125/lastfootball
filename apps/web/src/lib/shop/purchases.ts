import { tryAdminClient } from '@/lib/supabase/admin';
import type { StorePurchase } from '@/lib/shop/types';

type Recorded = 'granted' | 'refunded' | 'other_account' | 'unavailable';

/** One database call decides about the owner, so parallel repeats cannot count a purchase twice. */
export async function recordPurchase(userId: string, purchase: StorePurchase): Promise<Recorded> {
  const admin = tryAdminClient();
  if (!admin) return 'unavailable';
  const { data, error } = await admin.rpc(
    'record_store_purchase' as never,
    {
      p_user: userId,
      p_account: purchase.accountId,
      p_store: purchase.store,
      p_key: purchase.key,
      p_product: purchase.productId,
      p_environment: purchase.environment,
      p_status: purchase.status,
      p_purchased_at: purchase.purchasedAt,
    } as never,
  );
  const answer = data as unknown;
  if (!error && (answer === 'granted' || answer === 'refunded' || answer === 'other_account')) {
    return answer;
  }
  console.error('recordPurchase failed', { code: error?.code });
  return 'unavailable';
}

/** False only when the database did not answer. An unknown purchase is not an error. */
export async function updatePurchaseStatus(purchase: StorePurchase): Promise<boolean> {
  const admin = tryAdminClient();
  if (!admin) return false;
  const { error } = await admin.rpc(
    'set_store_purchase_status' as never,
    { p_store: purchase.store, p_key: purchase.key, p_status: purchase.status } as never,
  );
  if (error) console.error('updatePurchaseStatus failed', { code: error.code });
  return !error;
}

/** Null when the database did not answer: "owns nothing" would be a lie. */
export async function ownedProducts(userId: string): Promise<string[] | null> {
  const admin = tryAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from('store_purchases' as never)
    .select('product_id')
    .eq('user_id', userId)
    .eq('status', 'active');
  if (error) {
    console.error('ownedProducts failed', { code: error.code });
    return null;
  }
  return [...new Set((data as unknown as { product_id: string }[]).map((row) => row.product_id))];
}
