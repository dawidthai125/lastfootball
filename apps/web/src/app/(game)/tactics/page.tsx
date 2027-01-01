import { redirect } from 'next/navigation';

import { TacticsView } from '@/components/tactics/TacticsView';
import { EmptyState } from '@/components/ui';
import { getManagerClub } from '@/lib/club/get-manager-club';
import { ownerPerks } from '@/lib/shop/perks';
import { resolveClubSquad, SquadUnavailableError } from '@/lib/squad';
import { listClubPlayers } from '@/lib/squad/get-players';
import { FREE_TACTIC_SLOTS, PLUS_TACTIC_SLOTS } from '@/lib/tactics/club-tactic';
import { loadClubTactics } from '@/lib/tactics/store';

export default async function TacticsPage() {
  const club = await getManagerClub();
  if (!club) redirect('/welcome');
  const [stored, perks, rows] = await Promise.all([
    loadClubTactics(club.id),
    ownerPerks(club.ownerId),
    listClubPlayers(club.id),
  ]);
  let problem = stored ? null : 'Nie udało się odczytać taktyki. Odśwież stronę.';
  try {
    if (stored) {
      const squad = resolveClubSquad(club, rows);
      return (
        <TacticsView
          current={stored.current}
          saved={stored.saved}
          slots={perks.managerPlus ? PLUS_TACTIC_SLOTS : FREE_TACTIC_SLOTS}
          starters={squad.players
            .filter((p) => p.starter && p.status !== 'DEPARTED')
            .map((p) => ({
              id: p.id,
              name: p.name,
              number: p.shirtNumber,
              position: p.position,
              role: p.pitchRole ?? null,
            }))}
        />
      );
    }
  } catch (e) {
    if (!(e instanceof SquadUnavailableError)) throw e;
    problem = e.message;
  }
  return (
    <EmptyState
      waId="EMP-002"
      illustrationSrc="/assets/world-art/emp-002-empty-locker.png"
      title="Taktyka niedostępna"
      body={problem ?? 'Najpierw ustaw skład.'}
      links={[{ href: '/squad', label: 'Kadra' }]}
    />
  );
}
