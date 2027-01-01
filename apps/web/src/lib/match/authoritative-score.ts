import { getManagerClub } from '@/lib/club/get-manager-club';
import { createSessionFromFirstMatch } from '@/lib/first-match/create-session';
import { createSessionFromLeagueFixture } from '@/lib/fixtures/create-session';
import { getFixtureByIdForClub } from '@/lib/fixtures/get-fixture';
import { sessionFromKickoff, type KickoffSnapshot } from '@/lib/match/kickoff-snapshot';
import { newMatchSeed } from '@/lib/match/new-match-seed';
import type { ManagerLogEntry } from '@/lib/match/manager-commands';
import { parseOurFormation } from '@/lib/match/our-formation';
import { replayManagerMatch, type ReplayedMatch } from '@/lib/match/replay-manager-match';
import { loadTacticOrDefault } from '@/lib/tactics/store';
import { loadRivalSquad } from '@/lib/rivals/squad';
import { resolveMatchBench, resolveStartingXi, SquadUnavailableError } from '@/lib/squad';
import { lineupProblem } from '@/lib/squad/lineup-problem';
import type { PlayerRowDto } from '@/lib/squad/types';

/**
 * Official score of a league, cup or challenge match (D127).
 * Replays the decisions on the kickoff snapshot the live page stored (D130). Without one
 * it plays the stored squad at once, on a seed drawn here.
 */
export async function authoritativeManagerScore(
  fixtureId: string,
  players: readonly PlayerRowDto[],
  log: readonly ManagerLogEntry[],
  shape: unknown,
  today: string,
  kickoff: KickoffSnapshot | null = null,
): Promise<ReplayedMatch | { error: string }> {
  if (kickoff) {
    const session = sessionFromKickoff(kickoff);
    const score = replayManagerMatch(session, kickoff.fixture.isHome ? 'home' : 'away', log);
    session.dispose();
    return score ?? { error: 'Nie udało się policzyć wyniku. Spróbuj ponownie.' };
  }

  const club = await getManagerClub().catch(() => null);
  const dto = club ? await getFixtureByIdForClub(club.id, fixtureId) : null;
  if (!club || !dto) return { error: 'Nie znaleziono meczu.' };

  const problem = lineupProblem(club.id, players, today);
  if (problem) return { error: problem };

  try {
    const rival = dto.competition === 'challenge' ? await loadRivalSquad(dto.opponentClubId) : null;
    if (dto.competition === 'challenge' && !rival) {
      return { error: 'Rywal nie ma pełnej jedenastki.' };
    }
    const tactic = await loadTacticOrDefault(club.id);
    const session = createSessionFromLeagueFixture(
      club,
      { ...dto, matchSeed: newMatchSeed() },
      resolveStartingXi(players),
      resolveMatchBench(players, today),
      parseOurFormation(typeof shape === 'string' ? shape : null, tactic.formation),
      rival?.xi ?? null,
      {
        depth: true,
        ourTactic: tactic,
        ...(rival ? { theirBench: rival.bench, theirTactic: rival.tactic } : {}),
      },
    );
    const score = replayManagerMatch(session, dto.isHome ? 'home' : 'away', log);
    session.dispose();
    return score ?? { error: 'Nie udało się policzyć wyniku. Spróbuj ponownie.' };
  } catch (e) {
    if (e instanceof SquadUnavailableError) return { error: e.message };
    throw e;
  }
}

/** Onboarding match: same rule, no money in it. */
export async function authoritativeFirstMatchScore(
  players: readonly PlayerRowDto[],
  log: readonly ManagerLogEntry[],
): Promise<ReplayedMatch | { error: string }> {
  const club = await getManagerClub().catch(() => null);
  if (!club) return { error: 'Nie znaleziono klubu.' };
  try {
    const session = createSessionFromFirstMatch(
      club,
      resolveStartingXi(players),
      resolveMatchBench(players),
    );
    const score = replayManagerMatch(session, 'home', log);
    session.dispose();
    return score ?? { error: 'Nie udało się policzyć wyniku. Spróbuj ponownie.' };
  } catch (e) {
    if (e instanceof SquadUnavailableError) return { error: e.message };
    throw e;
  }
}
