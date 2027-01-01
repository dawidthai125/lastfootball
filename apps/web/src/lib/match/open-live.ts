import type { FormationCode } from '@lastfootball/lfe';

import type { ClubDto } from '@/lib/club/types';
import {
  resolveOpponentBench,
  resolveOpponentXi,
  type MatchExtra,
} from '@/lib/fixtures/create-session';
import type { FixtureDto } from '@/lib/fixtures/types';
import { prepareHumanLive } from '@/lib/league/human-league-store';
import { MATCH_RULES_VERSION, snapshotExtra } from '@/lib/match/kickoff-snapshot';
import type { KickoffSnapshot } from '@/lib/match/kickoff-snapshot';
import { enterMatch, startMatch } from '@/lib/match/kickoff-store';
import type { ManagerLogEntry } from '@/lib/match/manager-commands';
import { parseOurFormation } from '@/lib/match/our-formation';
import { loadRivalSquad } from '@/lib/rivals/squad';
import { resolveMatchBench, resolveStartingXi, type RosterPlayerSeed } from '@/lib/squad';
import { lineupProblem } from '@/lib/squad/lineup-problem';
import type { PlayerRowDto } from '@/lib/squad/types';
import { aiTactic } from '@/lib/tactics/club-tactic';
import { loadTacticOrDefault } from '@/lib/tactics/store';

export type OpenedMatch =
  | { readonly kind: 'blocked'; readonly sentence: string }
  | { readonly kind: 'other'; readonly fixtureId: string }
  | { readonly kind: 'lineup'; readonly problem: string; readonly formation: FormationCode }
  | {
      readonly kind: 'ready';
      readonly match: {
        readonly fixture: FixtureDto;
        readonly ourXi: readonly RosterPlayerSeed[];
        readonly ourBench: readonly RosterPlayerSeed[];
        readonly theirXi: readonly RosterPlayerSeed[] | null;
      };
      readonly extra: MatchExtra;
      readonly formation: FormationCode;
      /** The stored start of our own match. Null = a shared match, which is only watched. */
      readonly going: {
        readonly snapshot: KickoffSnapshot;
        readonly tick: number;
        readonly log: readonly ManagerLogEntry[];
      } | null;
    };

/**
 * Starts the match or goes back into it, for the site and the phone alike. Nothing of a match is
 * shown before its start is stored. The caller checks the owner, the fixture and its day.
 */
export async function openLiveMatch(
  club: ClubDto,
  dto: FixtureDto,
  players: readonly PlayerRowDto[],
  askedShape?: string | string[],
): Promise<OpenedMatch> {
  const tactic = await loadTacticOrDefault(club.id);
  const formation = parseOurFormation(askedShape, tactic.formation);
  if (dto.competition === 'human') {
    const human = await prepareHumanLive(club, dto);
    if (human.block) return { kind: 'blocked', sentence: human.block };
    return { kind: 'ready', match: human, extra: human.extra, formation, going: null };
  }
  let entry = await enterMatch(club.id, dto.id);
  if (entry.kind === 'error') {
    return { kind: 'blocked', sentence: 'Nie udało się odczytać meczu. Odśwież stronę.' };
  }
  if (entry.kind === 'new') {
    const problem = lineupProblem(club.id, players);
    if (problem) return { kind: 'lineup', problem, formation };
    const rival = dto.competition === 'challenge' ? await loadRivalSquad(dto.opponentClubId) : null;
    if (dto.competition === 'challenge' && !rival) {
      return { kind: 'lineup', problem: 'Rywal nie ma pełnej jedenastki.', formation: '4-4-2' };
    }
    entry = await startMatch(
      {
        club,
        fixture: dto,
        ourXi: resolveStartingXi(players),
        ourBench: resolveMatchBench(players),
        formation,
        theirXi: rival?.xi ?? resolveOpponentXi(club, dto),
        theirBench: rival?.bench ?? resolveOpponentBench(club, dto),
        ourTactic: { ...tactic, formation },
        theirTactic: rival?.tactic ?? aiTactic(dto.opponentClubId),
        rules: MATCH_RULES_VERSION,
      },
      entry.replaces,
    );
  }
  if (entry.kind === 'other') return { kind: 'other', fixtureId: entry.fixtureId };
  if (entry.kind !== 'resume') {
    return { kind: 'blocked', sentence: 'Nie udało się rozpocząć meczu. Odśwież stronę.' };
  }
  const { snapshot, tick, log } = entry;
  return {
    kind: 'ready',
    match: snapshot,
    // A resumed match keeps the rules and the bench it started with.
    extra: snapshotExtra(snapshot),
    formation: snapshot.formation,
    going: { snapshot, tick, log },
  };
}
