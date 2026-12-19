import { fail, ok } from '@/lib/api/http';
import { clubRoute, READ } from '@/lib/api/route';
import { playerView } from '@/lib/api/view';
import { resolveClubSquad, SquadUnavailableError } from '@/lib/squad';
import { listClubPlayers } from '@/lib/squad/get-players';
import { lineupProblem } from '@/lib/squad/lineup-problem';

export const dynamic = 'force-dynamic';

export const GET = clubRoute(
  READ,
  async ({ club }) => {
    const rows = await listClubPlayers(club.id);
    try {
      return ok({
        players: resolveClubSquad(club, rows).players.map(playerView),
        lineupProblem: lineupProblem(club.id, rows),
      });
    } catch (error) {
      if (error instanceof SquadUnavailableError) return fail('conflict', error.message);
      throw error;
    }
  },
  { beforeFirstMatch: true },
);
