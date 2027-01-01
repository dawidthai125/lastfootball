import { ownedProducts } from '@/lib/shop/purchases';

/** Looks and comfort only. Nothing here may reach the match engine (GDD §27, D168). */
export type OwnerPerks = {
  readonly crestPack: boolean;
  readonly kitPack: boolean;
  readonly managerPlus: boolean;
};

export const NO_PERKS: OwnerPerks = { crestPack: false, kitPack: false, managerPlus: false };

export function perksFrom(owned: readonly string[]): OwnerPerks {
  return {
    crestPack: owned.includes('crest_pack'),
    kitPack: owned.includes('kit_pack'),
    managerPlus: owned.includes('manager_plus'),
  };
}

export async function ownerPerks(userId: string): Promise<OwnerPerks> {
  return perksFrom((await ownedProducts(userId)) ?? []);
}
