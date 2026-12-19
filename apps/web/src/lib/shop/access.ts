import { env } from '@/config/env';

/**
 * The stores this account may buy in. Before the launch only test accounts are on the list,
 * so players do not see products that the published app does not sell yet.
 */
export function storesFor(userId: string) {
  const open = env.shopOpenFor.includes('all') || env.shopOpenFor.includes(userId);
  return {
    apple: open ? env.appleStore : null,
    google: open ? env.googleStore : null,
  };
}
