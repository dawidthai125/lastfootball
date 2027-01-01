import type { Ball } from './ball';
import { createBall } from './ball';
import type { Bench } from './bench';
import type { Card } from './card';
import type { MatchClock } from './clock';
import { createMatchClock } from './clock';
import type { Goal } from './goal';
import { createGoals } from './goal';
import type { Injury } from './injury';
import type { Lineup } from './lineup';
import type { MatchPhase } from './phase';
import type { Pitch } from './pitch';
import { DEFAULT_PITCH } from './pitch';
import type { Player } from './player';
import type { Referee } from './referee';
import { createReferee } from './referee';
import type { MatchRules } from './rules';
import { createMatchRules } from './rules';
import type { Score } from './score';
import { ZERO_SCORE } from './score';
import type { Stadium } from './stadium';
import { createStadium } from './stadium';
import type { Statistics } from './statistics';
import { createPlayersStatistics, emptyStatistics } from './statistics';
import type { Substitution } from './substitution';
import type { Team } from './team';
import type { MatchTactics } from './tactics';
import { createMatchTactics } from './tactics';
import type { Weather } from './weather';
import { createWeather } from './weather';

/**
 * Mutable-at-runtime match snapshot — treated as immutable value object per tick.
 * Clone / replace fields when advancing (replay-friendly).
 * Sole source of match truth for UI / Canvas (GAMEPLAY-01).
 */
export interface MatchState {
  readonly phase: MatchPhase;
  readonly clock: MatchClock;
  readonly score: Score;
  readonly homeTeam: Team;
  readonly awayTeam: Team;
  readonly homeLineup: Lineup;
  readonly awayLineup: Lineup;
  readonly homeBench: Bench;
  readonly awayBench: Bench;
  /** All players keyed participation — roster for both sides. */
  readonly players: readonly Player[];
  readonly ball: Ball;
  readonly pitch: Pitch;
  readonly goals: readonly [Goal, Goal];
  readonly referee: Referee;
  readonly weather: Weather;
  readonly stadium: Stadium;
  readonly substitutions: readonly Substitution[];
  readonly cards: readonly Card[];
  readonly injuries: readonly Injury[];
  readonly statistics: Statistics;
  /** Active tactics for `tacticsSide` (home until the session says otherwise). */
  readonly tactics: MatchTactics;
  /** Which side owns `tactics`. The other side stays on balanced dials. */
  readonly tacticsSide: 'home' | 'away';
  /** Tactics of the other side. Absent = balanced dials. */
  readonly rivalTactics?: MatchTactics;
  /** Morale points each side got from the half-time talk. Absent = nobody spoke. */
  readonly teamTalks?: Readonly<Partial<Record<'home' | 'away', number>>>;
  /** Full match rules, or null for a match that plays without them. */
  readonly rules: MatchRules | null;
  /** Tick index mirrored from simulation when bound (0 until core wiring). */
  readonly tick: number;
}

export interface CreateMatchStateInput {
  homeTeam: Team;
  awayTeam: Team;
  homeLineup: Lineup;
  awayLineup: Lineup;
  homeBench: Bench;
  awayBench: Bench;
  players: readonly Player[];
  pitch?: Pitch;
  referee?: Referee;
  weather?: Weather;
  stadium?: Stadium;
  phase?: MatchPhase;
  tacticsSide?: 'home' | 'away';
  /** Omitted keeps the match without full rules. */
  rules?: Partial<MatchRules>;
  /** Kickoff pressing for the tactics owner. Omitted keeps 50. */
  openingPressing?: number;
  /** Kickoff tempo for the tactics owner. Omitted keeps 50. */
  openingTempo?: number;
  /** Kickoff width for the tactics owner. Omitted keeps 50. */
  openingWidth?: number;
  /** Kickoff mentality for the tactics owner. Omitted keeps 50. */
  openingMentality?: number;
  /** Player id → duty, for the tactics owner. */
  duties?: Readonly<Record<string, string>>;
  /** Kickoff tactics of the other side. Omitted keeps balanced dials. */
  rivalTactics?: Partial<MatchTactics>;
}

function openingPressingOf(value: number | undefined): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(100, Math.trunc(value)));
}

export function createMatchState(input: CreateMatchStateInput): MatchState {
  const pitch = input.pitch ?? DEFAULT_PITCH;
  return Object.freeze({
    phase: input.phase ?? 'PRE_MATCH',
    clock: createMatchClock(),
    score: ZERO_SCORE,
    homeTeam: input.homeTeam,
    awayTeam: input.awayTeam,
    homeLineup: input.homeLineup,
    awayLineup: input.awayLineup,
    homeBench: input.homeBench,
    awayBench: input.awayBench,
    players: Object.freeze([...input.players]),
    ball: createBall({ position: pitch.centreSpot }),
    pitch,
    goals: createGoals(pitch.length, pitch.width),
    referee: input.referee ?? createReferee(),
    weather: input.weather ?? createWeather(),
    stadium: input.stadium ?? createStadium(),
    substitutions: Object.freeze([]),
    cards: Object.freeze([]),
    injuries: Object.freeze([]),
    statistics: emptyStatistics(createPlayersStatistics(input.players)),
    tactics: createMatchTactics({
      formationCode:
        (input.tacticsSide ?? 'home') === 'home'
          ? input.homeLineup.formationCode
          : input.awayLineup.formationCode,
      ...(openingPressingOf(input.openingPressing) === undefined
        ? {}
        : { pressing: openingPressingOf(input.openingPressing) }),
      ...(openingPressingOf(input.openingTempo) === undefined
        ? {}
        : { tempo: openingPressingOf(input.openingTempo) }),
      ...(openingPressingOf(input.openingWidth) === undefined
        ? {}
        : { width: openingPressingOf(input.openingWidth) }),
      ...(openingPressingOf(input.openingMentality) === undefined
        ? {}
        : { mentality: openingPressingOf(input.openingMentality) }),
      ...(input.duties ? { playerInstructions: input.duties } : {}),
    }),
    tacticsSide: input.tacticsSide ?? 'home',
    ...(input.rivalTactics
      ? {
          rivalTactics: createMatchTactics({
            ...input.rivalTactics,
            formationCode: ((input.tacticsSide ?? 'home') === 'home'
              ? input.awayLineup
              : input.homeLineup
            ).formationCode,
          }),
        }
      : {}),
    rules: input.rules ? createMatchRules(input.rules) : null,
    tick: 0,
  });
}

/** Dials for one side. The other side has its own, or balanced ones. */
export function tacticsOwnedBy(state: MatchState, side: 'home' | 'away'): MatchTactics {
  if (side === state.tacticsSide) return state.tactics;
  if (state.rivalTactics) return state.rivalTactics;
  if (state.rivalTactics) return state.rivalTactics;
  const lineup = side === 'home' ? state.homeLineup : state.awayLineup;
  return createMatchTactics({ formationCode: lineup.formationCode });
}
