import { ApiError } from '@/lib/api';

/** Subset of the answers that expo-iap understands. */
export type Verdict =
  | { status: 'entitled'; alreadyGranted: boolean }
  | { status: 'store_pending' }
  | { status: 'invalid'; reason?: string }
  | { status: 'verification_delayed'; retryAfterMs: number };

const RETRY_MS = 60_000;

/**
 * Asks our server about one purchase. Only a clear refusal ends it: after a lost connection or
 * a server failure the purchase stays open in the store and is checked again later.
 */
export async function confirmPurchase(
  send: (body: Record<string, string>) => Promise<unknown>,
  proof: { readonly store: 'apple' | 'google'; readonly purchaseToken: string },
): Promise<Verdict> {
  try {
    await send(
      proof.store === 'apple'
        ? { store: 'apple', transaction: proof.purchaseToken }
        : { store: 'google', purchaseToken: proof.purchaseToken },
    );
    return { status: 'entitled', alreadyGranted: false };
  } catch (error) {
    if (error instanceof ApiError && error.code === 'conflict') return { status: 'store_pending' };
    if (error instanceof ApiError && error.code === 'rejected') {
      return { status: 'invalid', reason: error.message };
    }
    return { status: 'verification_delayed', retryAfterMs: RETRY_MS };
  }
}
