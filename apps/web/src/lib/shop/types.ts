export type StoreName = 'apple' | 'google';

/** One purchase as the store describes it now. Never built from what the phone claims. */
export type StorePurchase = {
  readonly store: StoreName;
  /** The same for every repeat, restore and notification of one purchase. */
  readonly key: string;
  readonly productId: string;
  readonly environment: 'production' | 'sandbox';
  /** Account that pressed "buy", when the store passed it on. */
  readonly accountId: string | null;
  readonly purchasedAt: string;
  readonly status: 'active' | 'refunded' | 'pending';
};

/** `invalid`: the store does not know this purchase. `unavailable`: ask again later. */
export type StoreAnswer = StorePurchase | 'invalid' | 'unavailable';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function accountIdOf(value: string | null | undefined): string | null {
  return value && UUID.test(value) ? value.toLowerCase() : null;
}
