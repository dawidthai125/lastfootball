import type { Shop } from '@/lib/types';

import type { ShopState } from './context';

export type StoreView = Pick<ShopState, 'prices' | 'storeReady' | 'busy' | 'message'> & {
  readonly buy: (productId: string) => void;
  readonly restore: () => void;
};

export type StoreProps = {
  readonly shop: Shop;
  readonly onChange: (view: StoreView) => void;
  /** Something may have been granted: read the list from the server again. */
  readonly onGranted: () => void;
};
