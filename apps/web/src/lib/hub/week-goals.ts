import { warsawDateKey } from '@/lib/fixtures/matchday-gate';
import type { FixtureDto } from '@/lib/fixtures/types';

/** Weekly goals (D167): counted from played matches, Warsaw week Monday to Sunday. No reward. */
export const WEEK_MATCHES = 3;
export const WEEK_GOALS = 5;

export type WeekGoal = {
  readonly id: 'matches' | 'win' | 'goals';
  readonly label: string;
  readonly progress: number;
  readonly target: number;
  readonly done: boolean;
};

export type WeekSummary = {
  readonly goals: readonly WeekGoal[];
  readonly doneCount: number;
  /** Days left in the week, counting today. */
  readonly daysLeft: number;
  /** One sentence about today's matches. */
  readonly todayLine: string;
};

const DAY = 86_400_000;

function dayNumber(key: string): number {
  return Math.floor(Date.parse(`${key}T12:00:00Z`) / DAY);
}

/** 0 for Monday … 6 for Sunday. */
function weekdayIndex(key: string): number {
  return (new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7;
}

function own(fixture: FixtureDto): number {
  return (fixture.isHome ? fixture.homeScore : fixture.awayScore) ?? 0;
}

function against(fixture: FixtureDto): number {
  return (fixture.isHome ? fixture.awayScore : fixture.homeScore) ?? 0;
}

function playedKey(fixture: FixtureDto): string | null {
  if (fixture.status !== 'played' || !fixture.playedAt) return null;
  const at = new Date(fixture.playedAt);
  return Number.isNaN(at.getTime()) ? null : warsawDateKey(at);
}

export function resolveWeekSummary(fixtures: readonly FixtureDto[], now: Date): WeekSummary {
  const today = warsawDateKey(now);
  const start = dayNumber(today) - weekdayIndex(today);
  const inWeek = fixtures.filter((fixture) => {
    const key = playedKey(fixture);
    if (!key) return false;
    const n = dayNumber(key);
    return n >= start && n < start + 7;
  });
  const todays = inWeek.filter((fixture) => playedKey(fixture) === today);
  const wins = inWeek.filter((fixture) => own(fixture) > against(fixture)).length;
  const scored = inWeek.reduce((sum, fixture) => sum + own(fixture), 0);
  const make = (id: WeekGoal['id'], label: string, value: number, target: number): WeekGoal => ({
    id,
    label,
    progress: Math.min(value, target),
    target,
    done: value >= target,
  });
  const goals = [
    make('matches', `Rozegraj ${WEEK_MATCHES} mecze`, inWeek.length, WEEK_MATCHES),
    make('win', 'Wygraj mecz', wins, 1),
    make('goals', `Strzel ${WEEK_GOALS} goli`, scored, WEEK_GOALS),
  ];
  const todayLine =
    todays.length === 0
      ? 'Dziś jeszcze bez meczu.'
      : todays.length === 1
        ? `Dziś: ${own(todays[0]!)}:${against(todays[0]!)}.`
        : `Dziś rozegrane mecze: ${todays.length}.`;
  return {
    goals,
    doneCount: goals.filter((goal) => goal.done).length,
    daysLeft: 7 - weekdayIndex(today),
    todayLine,
  };
}
