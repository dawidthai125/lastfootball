import type { EngineEvent, MatchState } from '@lastfootball/lfe';

import type { LiveEventKind } from '@/data/fixtures';
import { commentaryLine } from '@/lib/match/commentary';

/** One line of the live feed, the same on the site and on the phone. */
export type LiveFeedItem = {
  id: string;
  minute: string;
  kind: LiveEventKind;
  text: string;
  highlight?: boolean;
};

const FEED_TYPES = new Set([
  'MATCH_START',
  'HALF_END',
  'MATCH_END',
  'GOAL',
  'SHOT',
  'ATTACK',
  'FOUL',
  'CORNER',
  'CARD',
  'INJURY',
  'PENALTY',
  'FREE_KICK',
  'OFFSIDE',
  'SUBSTITUTION',
  'FORMATION_CHANGE',
  'SYSTEM',
]);

export function isFeedEvent(e: EngineEvent): boolean {
  if (!FEED_TYPES.has(String(e.type))) return false;
  if (e.type !== 'SYSTEM') return true;
  const kind = (e.payload as { readonly kind?: unknown } | undefined)?.kind;
  return kind !== 'lifecycle' && kind !== 'kickoff';
}

export const isLastingEvent = (e: EngineEvent): boolean => LASTING_TYPES.has(String(e.type));

export function formatClock(displayMinute: number): string {
  const m = Math.floor(displayMinute);
  const s = Math.floor((displayMinute - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const LASTING_TYPES: ReadonlySet<string> = new Set(['GOAL', 'CARD', 'INJURY', 'SUBSTITUTION']);

export function mapPeriod(phase: string, period: string): string {
  if (phase === 'FINISHED') return 'Koniec';
  if (phase === 'FULL_TIME') return 'Koniec regulaminowy';
  if (phase === 'PENALTIES') return 'Karne';
  if (phase === 'PRE_MATCH' || period === 'pre_match') return 'Przed meczem';
  if (period === 'first_half' || phase === 'FIRST_HALF') return '1. połowa';
  if (period === 'second_half' || phase === 'SECOND_HALF') return '2. połowa';
  if (period === 'half_time' || phase === 'HALF_TIME') return 'Przerwa';
  if (phase === 'EXTRA_TIME' || period === 'extra_time_first' || period === 'extra_time_second') {
    return 'Dogrywka';
  }
  if (phase === 'PENALTIES' || period === 'penalties') return 'Karne';
  return phase;
}

export function mapFeedItem(
  e: EngineEvent,
  index: number,
  minute: number,
  players: MatchState['players'],
  teams: { homeName: string; awayName: string },
): LiveFeedItem {
  const rawMinute =
    e.payload && typeof e.payload === 'object' && 'minute' in e.payload
      ? Number((e.payload as { minute: number }).minute)
      : Number.NaN;
  const payloadMinute = Number.isFinite(rawMinute)
    ? rawMinute
    : e.type === 'MATCH_START'
      ? 0
      : isSecondHalfStart(e)
        ? 45
        : minute;
  return {
    id: `ev-${index}-${e.type}-${e.tick}`,
    minute: `${Math.floor(payloadMinute)}'`,
    kind: eventKind(String(e.type)),
    text: humanizeEvent(e, players, teams),
    highlight: e.type === 'GOAL',
  };
}

function isSecondHalfStart(e: EngineEvent): boolean {
  return (
    e.type === 'SYSTEM' &&
    (e.payload as { readonly kind?: unknown } | undefined)?.kind === 'second_half_start'
  );
}

function eventKind(type: string): LiveEventKind {
  switch (type) {
    case 'GOAL':
      return 'goal';
    case 'CARD':
    case 'INJURY':
      return 'card';
    case 'SUBSTITUTION':
      return 'sub';
    case 'SHOT':
    case 'ATTACK':
    case 'PENALTY':
    case 'FREE_KICK':
      return 'shot';
    case 'CORNER':
      return 'corner';
    default:
      return 'info';
  }
}

function nameOf(players: MatchState['players'], id: string): string {
  return players.find((player) => player.id === id)?.name ?? 'zawodnik';
}

function humanizeEvent(
  e: EngineEvent,
  players: MatchState['players'],
  teams: { homeName: string; awayName: string },
): string {
  return commentaryLine(
    { type: e.type, payload: e.payload },
    {
      homeName: teams.homeName,
      awayName: teams.awayName,
      playerName: (id) => nameOf(players, id),
    },
  );
}
