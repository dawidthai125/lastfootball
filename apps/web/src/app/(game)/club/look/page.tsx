import { redirect } from 'next/navigation';

import { ClubLookView } from '@/components/club/ClubLookView';
import { getManagerClub } from '@/lib/club/get-manager-club';
import { ownerPerks } from '@/lib/shop/perks';

export default async function ClubLookPage() {
  const club = await getManagerClub();
  if (!club) redirect('/welcome');
  return <ClubLookView club={club} perks={await ownerPerks(club.ownerId)} />;
}
