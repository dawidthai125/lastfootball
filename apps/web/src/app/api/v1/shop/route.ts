import { fail, ok } from '@/lib/api/http';
import { READ, userRoute } from '@/lib/api/route';
import { storesFor } from '@/lib/shop/access';
import { productsFor } from '@/lib/shop/catalog';
import { ownedProducts } from '@/lib/shop/purchases';

export const dynamic = 'force-dynamic';

/** Prices come from the store itself, in the currency of the player. */
export const GET = userRoute(READ, async ({ request, user }) => {
  const access = storesFor(user.id);
  const stores = { apple: access.apple !== null, google: access.google !== null };
  if (!stores.apple && !stores.google) {
    return ok({ stores, accountToken: user.id, products: [] });
  }
  const owned = await ownedProducts(user.id);
  if (!owned) return fail('unavailable');
  // The first app does not send it.
  const catalog = Number(new URL(request.url).searchParams.get('catalog')) || 1;
  return ok({
    stores,
    // The app hands it to the store, so a purchase stays with the account that made it.
    accountToken: user.id,
    products: productsFor(catalog, owned).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      onSale: p.active,
      owned: owned.includes(p.id),
    })),
  });
});
