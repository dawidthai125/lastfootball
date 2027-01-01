import type { MatchSession, PitchSide } from '@lastfootball/lfe';

import { fail } from '@/lib/api/http';
import { upcomingKickoffSentence } from '@/lib/match/upcoming-kickoff-block';
import type { ClubDto } from '@/lib/club/types';
import { FIRST_MATCH_BOT, FIRST_MATCH_ID } from '@/lib/first-match/constants';
import { createSessionFromFirstMatch } from '@/lib/first-match/create-session';
import { createSessionFromLeagueFixture } from '@/lib/fixtures/create-session';
import type { FixtureDto } from '@/lib/fixtures/types';
import { OPEN_MATCH_ERROR } from '@/lib/match/kickoff-store';
import { isFeedEvent, mapFeedItem, mapPeriod } from '@/lib/match/live-feed';
import {
  LIVE_COMMANDS,
  LIVE_SUB_LIMIT,
  managerCommand,
  managerSubstitution,
  SUB_COMMAND,
  type ManagerLogEntry,
} from '@/lib/match/manager-commands';
import { matchPlayerLines } from '@/lib/match/match-players';
import { openLiveMatch } from '@/lib/match/open-live';
import { HIDDEN_CLUB, hiddenClubIds, playerRivalId } from '@/lib/moderation/hidden-clubs';
import { kickOffSession, playToTick } from '@/lib/match/replay-manager-match';
import { resolveMatchBench, resolveStartingXi, SquadUnavailableError } from '@/lib/squad';
import { listClubPlayers } from '@/lib/squad/get-players';

/** A frame each quarter of a minute. The phone draws the way between two of them. */
const FRAME_TICKS = 5;
const MAX_TICK = 20_000;

/** A match ready to be played on the server. Nothing in it is decided by the phone. */
export type LiveSource = {
  readonly session: MatchSession;
  readonly side: PitchSide;
  readonly home: { readonly name: string; readonly shortName: string };
  readonly away: { readonly name: string; readonly shortName: string };
  /** A shared match is only watched. */
  readonly watchOnly: boolean;
  /** Our bench as it was at the start. */
  readonly bench: readonly string[];
  /** Null = nothing is stored, as in the first match. */
  readonly stored: { readonly tick: number; readonly log: readonly ManagerLogEntry[] } | null;
};

export async function openLiveSource(
  club: ClubDto,
  dto: FixtureDto | null,
): Promise<{ source: LiveSource } | { block: string }> {
  const ours = { name: club.name, shortName: club.shortName };
  const players = await listClubPlayers(club.id);
  try {
    if (!dto) {
      const bench = resolveMatchBench(players);
      return {
        source: {
          session: createSessionFromFirstMatch(club, resolveStartingXi(players), bench),
          side: 'home',
          home: ours,
          away: { name: FIRST_MATCH_BOT.name, shortName: FIRST_MATCH_BOT.shortName },
          watchOnly: false,
          bench: bench.map((p) => p.id),
          stored: null,
        },
      };
    }
    const sentence = await upcomingKickoffSentence(dto.id);
    if (sentence) return { block: sentence };
    const opened = await openLiveMatch(club, dto, players);
    if (opened.kind === 'blocked') return { block: opened.sentence };
    if (opened.kind === 'other') return { block: OPEN_MATCH_ERROR };
    if (opened.kind === 'lineup') return { block: opened.problem };
    const { match, going } = opened;
    const rivalId = playerRivalId(dto);
    const hidden = rivalId !== null && (await hiddenClubIds(club.ownerId)).has(rivalId);
    const { name, shortName } = hidden ? HIDDEN_CLUB : match.fixture.opponent;
    const theirs = { name, shortName };
    const isHome = match.fixture.isHome;
    return {
      source: {
        session: createSessionFromLeagueFixture(
          going?.snapshot.club ?? club,
          match.fixture,
          match.ourXi,
          match.ourBench,
          opened.formation,
          match.theirXi,
          opened.extra,
        ),
        side: isHome ? 'home' : 'away',
        home: isHome ? ours : theirs,
        away: isHome ? theirs : ours,
        watchOnly: going === null,
        bench: match.ourBench.map((p) => p.id),
        stored: going ? { tick: going.tick, log: going.log } : null,
      },
    };
  } catch (error) {
    if (error instanceof SquadUnavailableError) return { block: error.message };
    throw error;
  }
}

const REFUSED_SUB = 'Ta zmiana nie weszła. Wybierz kogoś z boiska i kogoś z ławki.';
const REFUSED_TALK = 'Z drużyną rozmawiasz raz: od przerwy do 60. minuty.';

/** Plays to the tick and gives one new order there. The answer is the log to keep, or why not. */
export function giveOrder(
  source: LiveSource,
  log: readonly ManagerLogEntry[],
  tick: number,
  order: { readonly c: string; readonly o?: string; readonly i?: string },
): { log: readonly ManagerLogEntry[] } | { error: string } {
  const { session, side } = source;
  kickOffSession(session);
  playToTick(session, side, log, tick);
  const state = session.getMatchState();
  if (state.phase === 'FINISHED' || state.phase === 'FULL_TIME') {
    return { error: 'Mecz już się skończył.' };
  }
  const at = session.context().tick;
  if (order.c === SUB_COMMAND) {
    if (state.substitutions.filter((sub) => sub.side === side).length >= LIVE_SUB_LIMIT) {
      return { error: `Wykorzystałeś ${LIVE_SUB_LIMIT} zmiany.` };
    }
    if (!order.o || !order.i) return { error: REFUSED_SUB };
    return session.dispatch(managerSubstitution(order.o, order.i, at, side)).ok
      ? { log: [...log, { t: at, c: SUB_COMMAND, o: order.o, i: order.i }] }
      : { error: REFUSED_SUB };
  }
  const command = managerCommand(order.c, at, side);
  if (!command || !session.dispatch(command).ok) {
    return {
      error: order.c.startsWith('talk-') ? REFUSED_TALK : 'Tego polecenia nie można teraz wydać.',
    };
  }
  return { log: [...log, { t: at, c: order.c }] };
}

/** The match from `fromTick` to its end, with every decision made so far. */
export function liveTimeline(
  source: LiveSource,
  log: readonly ManagerLogEntry[],
  fromTick: number,
) {
  const { session, side } = source;
  const pitch = session.getMatchState().pitch;
  const roster = session.getMatchState().players;
  const indexOf = new Map(roster.map((p, n) => [String(p.id), n]));
  const names = { homeName: source.home.name, awayName: source.away.name };
  const frames: number[][] = [];
  const periods: { t: number; label: string }[] = [];
  /** `energy`: our players as [index, energy]; the energy of the rival stays unknown. */
  const stats: { t: number; home: number[]; away: number[]; energy: [number, number][] }[] = [];
  const events: {
    t: number;
    minute: string;
    kind: string;
    text: string;
    home: number;
    away: number;
    highlight: boolean;
    out?: string;
    in?: string;
  }[] = [];
  let seen = 0;

  const capture = (force = false) => {
    const state = session.getMatchState();
    const tick = session.context().tick;
    const history = session.context().events.history();
    for (; seen < history.length; seen += 1) {
      const event = history[seen]!;
      if (!isFeedEvent(event)) continue;
      const line = mapFeedItem(event, seen, state.clock.displayMinute, state.players, names);
      if (!line.text.trim()) continue;
      const swap = event.payload as { playerOutId?: string; playerInId?: string } | undefined;
      events.push({
        t: tick,
        minute: line.minute,
        kind: line.kind,
        text: line.text,
        home: state.score.home,
        away: state.score.away,
        highlight: line.highlight === true,
        ...(event.type === 'SUBSTITUTION' && swap?.playerOutId && swap.playerInId
          ? { out: swap.playerOutId, in: swap.playerInId }
          : {}),
      });
    }
    const label = mapPeriod(state.phase, state.clock.period);
    if (periods.at(-1)?.label !== label) periods.push({ t: tick, label });
    if (!force && (tick < fromTick || tick % FRAME_TICKS !== 0)) return;
    const spatial = session.getSpatialState();
    const permille = (value: number, size: number) =>
      Math.max(0, Math.min(1000, Math.round((value / size) * 1000)));
    const frame = [
      tick,
      Math.round(state.clock.displayMinute * 10),
      permille(spatial.ball.position.x, pitch.length),
      permille(spatial.ball.position.y, pitch.width),
    ];
    for (const p of spatial.players) {
      const index = indexOf.get(String(p.playerId));
      if (index === undefined) continue;
      frame.push(index, permille(p.position.x, pitch.length), permille(p.position.y, pitch.width));
    }
    if (frames.at(-1)?.[0] !== tick) frames.push(frame);
    if (stats.length > 0 && !force && tick - stats.at(-1)!.t < 20) return;
    const { home, away } = state.statistics;
    const held = home.possessionTicks + away.possessionTicks;
    const share = held === 0 ? 50 : Math.round((home.possessionTicks / held) * 100);
    const row = (team: typeof home, possession: number) => [
      possession,
      team.shots,
      team.shotsOnTarget,
      team.corners,
      team.fouls,
      team.offsides,
      team.yellowCards,
      team.redCards,
    ];
    stats.push({
      t: tick,
      home: row(home, share),
      away: row(away, 100 - share),
      energy: state.players.flatMap((p): [number, number][] => {
        const index = indexOf.get(String(p.id));
        return p.side === side && index !== undefined
          ? [[index, Math.round(p.condition.energy)]]
          : [];
      }),
    });
  };

  kickOffSession(session);
  session.context().events.flush();
  capture();
  playToTick(session, side, log, MAX_TICK, () => {
    session.context().events.flush();
    capture();
  });
  capture(true);
  const end = session.getMatchState();
  return {
    side,
    watchOnly: source.watchOnly,
    home: source.home,
    away: source.away,
    fromTick,
    endTick: session.context().tick,
    log,
    subLimit: LIVE_SUB_LIMIT,
    statLabels: [
      'Posiadanie %',
      'Strzały',
      'Celne',
      'Rożne',
      'Faule',
      'Spalone',
      'Żółte',
      'Czerwone',
    ],
    players: roster.map((p) => ({
      id: String(p.id),
      name: p.name,
      number: p.shirtNumber,
      side: p.side,
      role: p.preferredRole,
      energy: p.condition.energy,
      bench: p.side === side && source.bench.includes(String(p.id)),
    })),
    commands: source.watchOnly ? [] : LIVE_COMMANDS,
    frames,
    periods,
    stats,
    events,
    ratings: matchPlayerLines(end),
    score: { home: end.score.home, away: end.score.away },
  };
}

export const isFirstMatchId = (id: string | undefined): boolean => id === FIRST_MATCH_ID;
export const liveConflict = () =>
  fail('conflict', 'Ten mecz poszedł dalej w innym oknie. Wejdź w mecz jeszcze raz.');
