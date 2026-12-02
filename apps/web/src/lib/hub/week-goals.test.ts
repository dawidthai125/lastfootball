import { describe, expect, it } from 'vitest';

import type { FixtureDto } from '@/lib/fixtures/types';

import { resolveWeekSummary } from './week-goals';

function played(playedAt: string, home: number, away: number, isHome = true): FixtureDto {
  return {
    id: playedAt,
    clubId: 'c',
    matchday: 1,
    competition: 'league',
    opponentClubId: 'o',
    opponent: { id: 'o', name: 'O', shortName: 'OOO' },
    isHome,
    status: 'played',
    homeScore: home,
    awayScore: away,
    playedAt,
    createdAt: playedAt,
  } as FixtureDto;
}

// Wednesday 2026-12-02, 12:00 in Warsaw.
const now = new Date('2026-12-02T11:00:00Z');

describe('resolveWeekSummary', () => {
  it('counts matches, wins and goals of the Warsaw week only', () => {
    const fixtures = [
      played('2026-11-30T10:00:00Z', 3, 1), // Monday: win, 3 goals
      played('2026-12-02T06:00:00Z', 2, 2), // Wednesday: draw, 2 goals
      played('2026-11-29T18:00:00Z', 5, 0), // last Sunday: outside
    ];
    const week = resolveWeekSummary(fixtures, now);
    expect(week.goals.map((g) => [g.id, g.progress, g.done])).toEqual([
      ['matches', 2, false],
      ['win', 1, true],
      ['goals', 5, true],
    ]);
    expect(week.doneCount).toBe(2);
    expect(week.daysLeft).toBe(5);
    expect(week.todayLine).toBe('Dziś: 2:2.');
  });

  it('uses the away side for goals and wins', () => {
    const week = resolveWeekSummary([played('2026-12-02T06:00:00Z', 0, 1, false)], now);
    expect(week.goals.find((g) => g.id === 'win')?.done).toBe(true);
    expect(week.goals.find((g) => g.id === 'goals')?.progress).toBe(1);
  });

  it('draws the week boundary at midnight in Warsaw, not in UTC', () => {
    // Sunday 23:30 UTC is already Monday 00:30 in Warsaw (winter time).
    const monday = new Date('2026-11-30T09:00:00Z');
    const week = resolveWeekSummary([played('2026-11-29T23:30:00Z', 1, 0)], monday);
    expect(week.goals[0]?.progress).toBe(1);
  });

  it('is empty before the first match', () => {
    const week = resolveWeekSummary([], now);
    expect(week.doneCount).toBe(0);
    expect(week.todayLine).toBe('Dziś jeszcze bez meczu.');
  });
});
