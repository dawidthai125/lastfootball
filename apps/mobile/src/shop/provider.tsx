import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { messageOf } from '@/lib/api';
import { api } from '@/lib/game';
import type { Shop } from '@/lib/types';

import { ShopContext, type ShopState } from './context';
import { Store } from './store';
import type { StoreView } from './store-props';

const CLOSED: StoreView = {
  prices: {},
  storeReady: false,
  busy: false,
  message: null,
  buy: () => undefined,
  restore: () => undefined,
};

export function storeOpen(shop: Shop): boolean {
  if (Platform.OS === 'ios') return shop.stores.apple;
  return Platform.OS === 'android' && shop.stores.google;
}

/**
 * Lives as long as the club screens, not only the shop screen: a purchase cut off by a lost
 * connection is finished at the next start. The phone store opens only when the server has it on.
 * It always wraps the screens and only `active` changes: adding it later would mount them again.
 */
export function ShopProvider({ active, children }: { active: boolean; children: ReactNode }) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<StoreView>(CLOSED);

  const reload = useCallback(async () => {
    const epoch = api.epoch();
    try {
      const next = await api.get<Shop>('/shop');
      if (epoch !== api.epoch()) return;
      setShop(next);
      setError(null);
    } catch (problem) {
      if (epoch === api.epoch()) setError(messageOf(problem));
    }
  }, []);
  useEffect(() => {
    if (!active) return undefined;
    void reload();
    // The next account must not see this one's shop.
    return () => {
      setShop(null);
      setError(null);
      setView(CLOSED);
    };
  }, [active, reload]);

  const value = useMemo<ShopState>(
    () => ({ shop, error, reload, ...view }),
    [shop, error, reload, view],
  );
  return (
    <ShopContext.Provider value={value}>
      {active && shop && storeOpen(shop) ? (
        <Store
          key={shop.accountToken}
          shop={shop}
          onChange={setView}
          onGranted={() => void reload()}
        />
      ) : null}
      {children}
    </ShopContext.Provider>
  );
}
