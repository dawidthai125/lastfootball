import { createContext, useContext } from 'react';

import type { Shop } from '@/lib/types';

export type ShopState = {
  readonly shop: Shop | null;
  /** The server did not answer. */
  readonly error: string | null;
  /** Empty until the store answers. */
  readonly prices: Readonly<Record<string, string>>;
  readonly storeReady: boolean;
  readonly busy: boolean;
  readonly message: { readonly text: string; readonly tone: 'ok' | 'warn' | 'danger' } | null;
  readonly reload: () => Promise<void>;
  readonly buy: (productId: string) => void;
  readonly restore: () => void;
};

export const ShopContext = createContext<ShopState | null>(null);

export function useShop(): ShopState {
  const shop = useContext(ShopContext);
  if (!shop) throw new Error('ShopProvider is missing');
  return shop;
}
