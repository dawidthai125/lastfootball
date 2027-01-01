import type { ClubDto } from '@/lib/club/types';
import { listClubFixtures } from '@/lib/fixtures';
import type { FixtureDto } from '@/lib/fixtures/types';
import { resolveRivalReport, type RivalReport } from '@/lib/match/rival-report';
import { listClubPlayers } from '@/lib/squad/get-players';
import { filterSeniorPlayers } from '@/lib/squad/types';

/** The report with our saved line-up. Null also when there is nobody to compare. */
export async function loadRivalReport(
  club: ClubDto,
  dto: FixtureDto,
  known?: readonly FixtureDto[],
): Promise<RivalReport | null> {
  if (dto.competition !== 'league' && dto.competition !== 'cup') return null;
  const [fixtures, players] = await Promise.all([
    known ?? listClubFixtures(club.id),
    listClubPlayers(club.id),
  ]);
  const ours = filterSeniorPlayers(players).filter((p) => p.starter);
  return ours.length ? resolveRivalReport(club, dto, fixtures, ours) : null;
}
