import {
  createBench,
  createLineup,
  createMatch,
  createPlayer,
  DEFAULT_PLAYER_ATTRIBUTES,
  DEFAULT_PLAYER_CONDITION,
  type FormationCode,
  type MatchSession,
  type PitchSide,
} from '@lastfootball/lfe';
import type { PlayerId } from '@lastfootball/domain';

import type { ClubDto } from '@/lib/club/types';
import type { FixtureDto } from '@/lib/fixtures/types';
import { hashSeed } from '@/lib/match/hash-seed';
import { orderForFormation } from '@/lib/match/order-xi';
import { aiTactic, type ClubTactic } from '@/lib/tactics/club-tactic';
import { clampSkill, mapPlayerSkillToLfeSkills } from '@/lib/match/map-player-skill-to-lfe';
import { homePitchBonus } from '@/lib/stadium/levels';
import { kickoffPressingWithLine } from '@/lib/training/press-line';
import { kickoffTempo, kickoffWidth } from '@/lib/training/style';
import { mapGroupsToLfeSkills } from '@/lib/squad/truth';
import { isCupFinal } from '@/lib/cup/matchdays';
import { resolveCupStrengthProfile } from '@/lib/league/league-strength-profile';
import { cupOpponentTier } from '@/lib/cup/cup-guests';
import { LIVE_SUB_LIMIT } from '@/lib/match/manager-commands';
import { seedOpponentBench, seedOpponentSquad, type RosterPlayerSeed } from '@/lib/squad';
import { talentAttributes, withTalentSkills } from '@/lib/squad/talents';

/** An average week: the form a level season settles at and the starting morale. */
const NEUTRAL_FORM = 65;
const NEUTRAL_MORALE = 60;

/**
 * What the engine reads as morale: half stored form, half stored morale, centred so an
 * ordinary player equals the default condition of an AI opponent. No stored morale → neutral.
 */
export function teamSpiritFromSeed(p: Pick<RosterPlayerSeed, 'form' | 'morale'>): number {
  const neutral = DEFAULT_PLAYER_CONDITION.morale;
  if (typeof p.morale !== 'number') return neutral;
  const form = p.form ?? NEUTRAL_FORM;
  const spirit = neutral + (form - NEUTRAL_FORM + (p.morale - NEUTRAL_MORALE)) / 2;
  return Math.max(0, Math.min(100, Math.round(spirit)));
}

function conditionFromSeed(p: RosterPlayerSeed) {
  const energy = p.energy ?? 80;
  return {
    energy,
    morale: teamSpiritFromSeed(p),
    freshness: energy,
    isInjured: false,
    isSuspended: false,
    yellowCards: 0,
    hasRedCard: false,
  };
}

/** Level 0 returns the same skills object, so old sims stay put. */
const PITCH_SKILLS = [
  'finishing',
  'ballControl',
  'shortPassing',
  'tackling',
  'composure',
  'positioning',
] as const;

function withHomePitch<T extends Readonly<Record<(typeof PITCH_SKILLS)[number], number>>>(
  skills: T,
  bonus: number,
): T {
  if (bonus <= 0) return skills;
  const better = { ...skills } as Record<string, number>;
  for (const key of PITCH_SKILLS) better[key] = clampSkill(skills[key] + bonus);
  return better as T;
}

/** Opponent condition only when the seed actually carries it, so AI matches stay put. */
function conditionForOpponent(p: RosterPlayerSeed) {
  if (typeof p.energy !== 'number' && typeof p.form !== 'number') return undefined;
  return conditionFromSeed(p);
}

function sharedCondition(p: RosterPlayerSeed) {
  const condition = conditionForOpponent(p);
  return condition ? { condition } : {};
}

/** The chosen captain, or the best leader of the eleven when he is not in it (D158). */
function captainOf(xi: readonly RosterPlayerSeed[], fullRules: boolean): PlayerId | undefined {
  const chosen = xi.find((p) => p.captain);
  if (chosen || !fullRules) return chosen?.id as PlayerId | undefined;
  let best: RosterPlayerSeed | undefined;
  for (const p of xi) {
    if (p.leadership === undefined) continue;
    if (
      !best ||
      p.leadership > best.leadership! ||
      (p.leadership === best.leadership && p.id < best.id)
    ) {
      best = p;
    }
  }
  return best?.id as PlayerId | undefined;
}

/** AI rival of this fixture. Also frozen in the kickoff copy (D130). */
export function resolveOpponentXi(
  club: Pick<ClubDto, 'leagueTier'>,
  fixture: Pick<FixtureDto, 'competition' | 'opponentClubId'>,
): readonly RosterPlayerSeed[] {
  if (fixture.competition !== 'cup') {
    return seedOpponentSquad(fixture.opponentClubId, club.leagueTier);
  }
  const tier = cupOpponentTier(fixture.opponentClubId, club.leagueTier);
  return seedOpponentSquad(fixture.opponentClubId, tier, resolveCupStrengthProfile(tier));
}

/** Bench of that rival (D151). */
export function resolveOpponentBench(
  club: Pick<ClubDto, 'leagueTier'>,
  fixture: Pick<FixtureDto, 'competition' | 'opponentClubId'>,
): readonly RosterPlayerSeed[] {
  if (fixture.competition !== 'cup') {
    return seedOpponentBench(fixture.opponentClubId, club.leagueTier);
  }
  const tier = cupOpponentTier(fixture.opponentClubId, club.leagueTier);
  return seedOpponentBench(fixture.opponentClubId, tier, resolveCupStrengthProfile(tier));
}

export type MatchExtra = {
  readonly theirBench?: readonly RosterPlayerSeed[] | null;
  /** False only for a match that was opened before D151. */
  readonly fullRules?: boolean;
  /** Positions, duties and both sides' tactics count. Only for matches started with it. */
  readonly depth?: boolean;
  readonly ourTactic?: ClubTactic | null;
  readonly theirTactic?: ClubTactic | null;
  /** Training habits of the away club of a shared match. */
  readonly awayStyle?: SideStyle | null;
};

export type SideStyle = {
  readonly pressing: number;
  readonly tempo: number;
  readonly width: number;
  readonly line: 'high' | 'mid' | 'low';
  readonly shape: 'left_high' | 'right_high' | 'split' | 'flat';
};

/** Talents and leadership of a seed. A rival without them stays neutral. */
function traitsFromSeed(p: RosterPlayerSeed, fullRules: boolean) {
  if (!fullRules || (p.talents === undefined && p.leadership === undefined)) return {};
  return {
    attributes: { ...DEFAULT_PLAYER_ATTRIBUTES, ...talentAttributes(p.talents) },
    leadership: p.leadership ?? 50,
  };
}

function skillsFromSeed(p: RosterPlayerSeed, fullRules: boolean) {
  const skills = p.groups ? mapGroupsToLfeSkills(p.groups) : mapPlayerSkillToLfeSkills(p.skill!);
  return fullRules ? { ...skills, ...withTalentSkills(skills, p.talents) } : skills;
}

/**
 * League fixture → MatchSession.
 * Our XI skills from DB (`players.skill`); AI from League Strength Profile (tier).
 */
export function createSessionFromLeagueFixture(
  club: ClubDto,
  fixture: FixtureDto,
  ourXi: readonly RosterPlayerSeed[],
  ourBench: readonly RosterPlayerSeed[] = [],
  ourFormation: FormationCode = '4-4-2',
  theirXi?: readonly RosterPlayerSeed[] | null,
  extra: MatchExtra = {},
): MatchSession {
  // A match that started before full rules (D151) ends under the rules it started with.
  const fullRules = extra.fullRules !== false;
  const shared = typeof fixture.sharedSeed === 'number';
  const depth = fullRules && extra.depth === true;
  const ourTactic = depth ? (extra.ourTactic ?? null) : null;
  const theirTactic = depth
    ? (extra.theirTactic ?? (theirXi ? null : aiTactic(fixture.opponentClubId)))
    : null;
  const formation: FormationCode = shared ? (ourTactic?.formation ?? '4-4-2') : ourFormation;
  const theirFormation: FormationCode = theirTactic?.formation ?? '4-4-2';
  const our = orderForFormation(ourXi, formation, depth);
  const cup = fixture.competition === 'cup';
  const theirSource = theirXi && theirXi.length === 11 ? theirXi : resolveOpponentXi(club, fixture);
  const their = orderForFormation(theirSource, theirFormation, depth);
  const homeFormation: FormationCode = fixture.isHome ? formation : theirFormation;
  const awayFormation: FormationCode = fixture.isHome ? theirFormation : formation;

  const homeTeamId = 'team-home';
  const awayTeamId = 'team-away';

  const ourSide = fixture.isHome ? 'home' : 'away';
  const theirSide: PitchSide = fixture.isHome ? 'away' : 'home';
  const tacticsSide = shared ? 'home' : ourSide;
  const habit =
    tacticsSide === 'home' ? (fixture.homeStylePressing ?? 0) : (fixture.viewerStylePressing ?? 0);
  const pressLine =
    tacticsSide === 'home' ? (fixture.homePressLine ?? 'mid') : (fixture.viewerPressLine ?? 'mid');
  const pressShape =
    tacticsSide === 'home'
      ? (fixture.homePressShape ?? 'flat')
      : (fixture.viewerPressShape ?? 'flat');
  const tempoHabit =
    tacticsSide === 'home' ? (fixture.homeStyleTempo ?? 0) : (fixture.viewerStyleTempo ?? 0);
  const widthHabit =
    tacticsSide === 'home' ? (fixture.homeStyleWidth ?? 0) : (fixture.viewerStyleWidth ?? 0);
  const openingTactic = tacticsSide === ourSide ? ourTactic : theirTactic;
  const rivalTactic = tacticsSide === ourSide ? theirTactic : ourTactic;
  const rivalStyle = shared && depth ? extra.awayStyle : null;
  const pitchBonus = homePitchBonus(fixture.homePitchLevel ?? 0);

  const ourPlayers = our.map((p) => {
    if (p.skill == null || !Number.isFinite(p.skill)) {
      throw new Error(`League XI missing skill for player ${p.id}`);
    }
    return createPlayer({
      id: p.id as PlayerId,
      teamId: ourSide === 'home' ? homeTeamId : awayTeamId,
      side: ourSide,
      name: p.name,
      shirtNumber: p.number,
      preferredRole: p.role,
      skills: withHomePitch(skillsFromSeed(p, fullRules), ourSide === 'home' ? pitchBonus : 0),
      ...traitsFromSeed(p, fullRules),
      // A shared match must not depend on who watches: both sides follow the same rule.
      ...(shared ? sharedCondition(p) : { condition: conditionFromSeed(p) }),
    });
  });
  const benchSource = shared && !fullRules ? [] : ourBench;
  const benchPlayers = benchSource.map((p) => {
    if (p.skill == null || !Number.isFinite(p.skill)) {
      throw new Error(`League bench missing skill for player ${p.id}`);
    }
    return createPlayer({
      id: p.id as PlayerId,
      teamId: ourSide === 'home' ? homeTeamId : awayTeamId,
      side: ourSide,
      name: p.name,
      shirtNumber: p.number,
      preferredRole: p.role,
      skills: withHomePitch(skillsFromSeed(p, fullRules), ourSide === 'home' ? pitchBonus : 0),
      ...traitsFromSeed(p, fullRules),
      ...(shared ? sharedCondition(p) : { condition: conditionFromSeed(p) }),
    });
  });
  const theirBenchSource = fullRules
    ? (extra.theirBench ?? (theirXi ? [] : resolveOpponentBench(club, fixture)))
    : [];
  const theirBenchPlayers = theirBenchSource.map((p) => {
    if (p.skill == null || !Number.isFinite(p.skill)) {
      throw new Error(`League bench missing skill for player ${p.id}`);
    }
    return createPlayer({
      id: p.id as PlayerId,
      teamId: theirSide === 'home' ? homeTeamId : awayTeamId,
      side: theirSide,
      name: p.name,
      shirtNumber: p.number,
      preferredRole: p.role,
      skills: withHomePitch(skillsFromSeed(p, fullRules), theirSide === 'home' ? pitchBonus : 0),
      ...traitsFromSeed(p, fullRules),
      ...sharedCondition(p),
    });
  });
  const theirPlayers = their.map((p) => {
    if (p.skill == null || !Number.isFinite(p.skill)) {
      throw new Error(`Opponent seed missing skill for ${p.id}`);
    }
    return createPlayer({
      id: p.id as PlayerId,
      teamId: theirSide === 'home' ? homeTeamId : awayTeamId,
      side: theirSide,
      name: p.name,
      shirtNumber: p.number,
      preferredRole: p.role,
      skills: withHomePitch(skillsFromSeed(p, fullRules), theirSide === 'home' ? pitchBonus : 0),
      ...traitsFromSeed(p, fullRules),
      ...sharedCondition(p),
    });
  });

  const homePlayers = fixture.isHome ? ourPlayers : theirPlayers;
  const awayPlayers = fixture.isHome ? theirPlayers : ourPlayers;
  const homeIds = homePlayers.map((p) => p.id);
  const awayIds = awayPlayers.map((p) => p.id);
  const ourCaptain = captainOf(our, fullRules);
  const homeSeeds = fixture.isHome ? our : their;
  const homeCaptain = shared
    ? (captainOf(homeSeeds, fullRules) ?? homeIds[0]!)
    : fixture.isHome
      ? (ourCaptain ?? homeIds[0]!)
      : homeIds[0]!;
  const awaySeeds = fixture.isHome ? their : our;
  // Without full rules only the home side had a captain; he changed nothing then.
  const awayCaptain = fullRules ? (captainOf(awaySeeds, true) ?? null) : null;
  const ourSetPiece = (our.find((p) => p.setPiece)?.id as PlayerId | undefined) ?? null;
  const theirSetPiece = shared
    ? ((their.find((p) => p.setPiece)?.id as PlayerId | undefined) ?? null)
    : null;
  const homeSetPiece = fixture.isHome ? ourSetPiece : theirSetPiece;
  const awaySetPiece = fixture.isHome ? theirSetPiece : ourSetPiece;

  const homeName = fixture.isHome ? club.name : fixture.opponent.name;
  const awayName = fixture.isHome ? fixture.opponent.name : club.name;
  const homeShort = fixture.isHome ? club.shortName : fixture.opponent.shortName;
  const awayShort = fixture.isHome ? fixture.opponent.shortName : club.shortName;

  return createMatch({
    // Matches opened before the stored seed keep the one they started with.
    seed: fixture.sharedSeed ?? fixture.matchSeed ?? hashSeed(`${fixture.id}:${club.id}`),
    matchId: fixture.id,
    homeTeamId,
    awayTeamId,
    homeTeamName: homeName,
    awayTeamName: awayName,
    homeShortName: homeShort,
    awayShortName: awayShort,
    homeLineup: createLineup({
      side: 'home',
      formationCode: homeFormation,
      playerIds: homeIds,
      captainPlayerId: homeCaptain,
      setPiecePlayerId: homeSetPiece,
    }),
    awayLineup: createLineup({
      side: 'away',
      formationCode: awayFormation,
      playerIds: awayIds,
      captainPlayerId: awayCaptain,
      setPiecePlayerId: awaySetPiece,
    }),
    homeBench: createBench(
      'home',
      (fixture.isHome ? benchPlayers : theirBenchPlayers).map((p) => p.id),
    ),
    awayBench: createBench(
      'away',
      (fixture.isHome ? theirBenchPlayers : benchPlayers).map((p) => p.id),
    ),
    // Home first, so both clubs of a shared match build the very same list.
    players: shared
      ? [
          ...homePlayers,
          ...awayPlayers,
          ...(fixture.isHome ? benchPlayers : theirBenchPlayers),
          ...(fixture.isHome ? theirBenchPlayers : benchPlayers),
        ]
      : [...homePlayers, ...awayPlayers, ...benchPlayers, ...theirBenchPlayers],
    ...(fullRules
      ? {
          rules: {
            // Nobody leads a shared match live, so the engine makes both sides' changes.
            autoSides: shared ? (['home', 'away'] as const) : [theirSide],
            maxSubstitutions: LIVE_SUB_LIMIT,
            ...(depth ? { depth: true } : {}),
            ...(isCupFinal(fixture) ? { neutral: true } : {}),
          },
        }
      : {}),
    tacticsSide,
    openingPressing: kickoffPressingWithLine(habit, pressLine, pressShape),
    openingTempo: kickoffTempo(tempoHabit),
    openingWidth: kickoffWidth(widthHabit),
    ...(openingTactic
      ? { openingMentality: openingTactic.mentality, duties: openingTactic.roles }
      : {}),
    ...(rivalTactic || rivalStyle
      ? {
          rivalTactics: {
            ...(rivalTactic
              ? { mentality: rivalTactic.mentality, playerInstructions: rivalTactic.roles }
              : {}),
            ...(rivalStyle
              ? {
                  pressing: kickoffPressingWithLine(
                    rivalStyle.pressing,
                    rivalStyle.line,
                    rivalStyle.shape,
                  ),
                  tempo: kickoffTempo(rivalStyle.tempo),
                  width: kickoffWidth(rivalStyle.width),
                }
              : {}),
          },
        }
      : {}),
    settings: {
      halfDurationMs: 45_000,
      halfTimeDurationMs: 3_000,
      enableExtraTime: cup,
      enablePenalties: cup,
      // Same compression as regulation: 1 display minute = 1s. Extra time is 30'.
      extraTimeHalfMs: 15_000,
    },
  });
}
