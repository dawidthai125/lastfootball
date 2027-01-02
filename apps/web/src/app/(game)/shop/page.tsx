import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { ShopView } from '@/components/shop/ShopView';
import { getManagerClub } from '@/lib/club/get-manager-club';
import { ownedProducts } from '@/lib/shop/purchases';

export const metadata: Metadata = { title: 'Sklep' };

/** What the phone app sells, and what this account already has (D180). Nothing is sold here. */
export default async function ShopPage() {
  const club = await getManagerClub();
  if (!club) redirect('/welcome');
  return <ShopView club={club} owned={await ownedProducts(club.ownerId)} />;
}
