import { fail, ok } from '@/lib/api/http';
import { READ, userRoute } from '@/lib/api/route';
import { storesFor } from '@/lib/shop/access';
import { SHOP_PRODUCTS } from '@/lib/shop/catalog';
import { ownedProducts } from '@/lib/shop/purchases';

export const dynamic = 'force-dynamic';

/** Prices come from the store itself, in the currency of the player. */
export const GET = userRoute(READ, async ({ user }) => {
  const access = storesFor(user.id);
  const stores = { apple: access.apple !== null, google: access.google !== null };
  if (!stores.apple && !stores.google) {
    return ok({ stores, accountToken: user.id, products: [] });
  }
  const owned = await ownedProducts(user.id);
  if (!owned) return fail('unavailable');
  return ok({
    stores,
    // The app hands it to the store, so a purchase stays with the account that made it.
    accountToken: user.id,
    products: SHOP_PRODUCTS.filter((p) => p.active || owned.includes(p.id)).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      onSale: p.active,
      owned: owned.includes(p.id),
    })),
  });
});
