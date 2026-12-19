import { ok } from '@/lib/api/http';
import { clubRoute, READ } from '@/lib/api/route';
import { listClubFixtures } from '@/lib/fixtures';
import { resolveLeagueTable } from '@/lib/league';

export const dynamic = 'force-dynamic';

export const GET = clubRoute(READ, async ({ club }) => {
  const table = resolveLeagueTable(club, await listClubFixtures(club.id));
  return ok({
    leagueLabel: table.leagueLabel,
    seasonLabel: table.seasonLabel,
    rows: table.rows.map((row) => ({
      position: row.position,
      name: row.name,
      shortName: row.shortName,
      played: row.played,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      goalsFor: row.goalsFor,
      goalsAgainst: row.goalsAgainst,
      goalDifference: row.goalDifference,
      points: row.points,
      isMine: row.isPlayer,
    })),
  });
});
