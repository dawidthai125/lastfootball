/**
 * What the phone app may sell. Names the same as in both stores. Bought once, kept for good.
 * Nothing here may change a result, a level, prestige or training (GDD §27).
 * A product stays inactive until the owner approves it, and its effect works in the game.
 * Who may see an active product is decided by `SHOP_OPEN_FOR` on the server (see access.ts).
 */
export type ShopProduct = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly active: boolean;
  /** First app catalog that can use the product. Older apps have no screen for it. */
  readonly since: number;
};

export const SHOP_PRODUCTS: readonly ShopProduct[] = [
  {
    id: 'supporter_badge',
    name: 'Odznaka kibica',
    description: 'Złota odznaka przy nazwie Twojego klubu w aplikacji. Nie zmienia gry.',
    active: true,
    since: 1,
  },
  {
    id: 'crest_pack',
    name: 'Paczka herbów',
    description: '12 herbów w barwach Twojego klubu, z jego skrótem. Nie zmienia gry.',
    active: true,
    since: 2,
  },
  {
    id: 'kit_pack',
    name: 'Barwy i stroje',
    description: '12 nowych par barw i 7 wzorów koszulek. Nie zmienia gry.',
    active: true,
    since: 2,
  },
  {
    id: 'manager_plus',
    name: 'Menedżer Plus',
    description: '6 miejsc na taktyki zamiast 2 i raport ze statystykami drużyny. Nie zmienia gry.',
    active: true,
    since: 2,
  },
];

export function findProduct(id: string): ShopProduct | null {
  return SHOP_PRODUCTS.find((product) => product.id === id) ?? null;
}

/** What one app may offer: products it can use, and everything the player already has. */
export function productsFor(catalog: number, owned: readonly string[]): readonly ShopProduct[] {
  return SHOP_PRODUCTS.filter(
    (product) => owned.includes(product.id) || (product.active && product.since <= catalog),
  );
}
