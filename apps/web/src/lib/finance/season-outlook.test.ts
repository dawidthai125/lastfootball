import { describe, expect, it } from 'vitest';

import { resolveSeasonOutlook, seasonOutlookCopy } from '@/lib/finance/season-outlook';
import type { FinanceMovementCategory } from '@/lib/finance/types';

const START = '2027-01-01T10:00:00.000Z';
const move = (category: FinanceMovementCategory, amount: number, createdAt: string) => ({
  id: `${category}${createdAt}`,
  category,
  amount,
  createdAt,
  label: category,
  fixtureId: null,
});
const match = (isHome: boolean, score?: readonly [number, number]) => ({
  competition: 'league' as const,
  status: score ? ('played' as const) : ('scheduled' as const),
  isHome,
  homeScore: score?.[0] ?? null,
  awayScore: score?.[1] ?? null,
  createdAt: START,
});
const base = {
  cash: 100_000,
  movements: [],
  wages: 10_000,
  upkeep: 1_000,
  leagueTier: 'iv',
  standsLevel: 0,
  pricePercent: 100,
};

describe('season outlook', () => {
  it('counts only this season and keeps the sponsor paid just before the calendar', () => {
    const out = resolveSeasonOutlook({
      ...base,
      fixtures: [match(true)],
      movements: [
        move('wages', -9_000, '2027-01-01T09:58:00.000Z'),
        move('sponsor_base', 15_000, '2027-01-01T09:59:00.000Z'),
        move('match_reward', 13_000, '2027-01-02T10:00:00.000Z'),
        move('wages', -10_000, '2027-01-02T10:00:00.000Z'),
      ],
    });
    expect(out.groups).toEqual([
      { label: 'Nagrody za mecze', amount: 13_000 },
      { label: 'Sponsor i zarząd', amount: 15_000 },
      { label: 'Pensje', amount: -10_000 },
    ]);
    expect(out.balance).toBe(18_000);
  });

  it('has no pace before three matches and a better pace for a winning club', () => {
    const ahead = [match(true), match(false)];
    const early = resolveSeasonOutlook({ ...base, fixtures: [match(true, [1, 0]), ...ahead] });
    expect(early.forecast?.pace).toBeNull();
    const wins = [match(true, [1, 0]), match(false, [0, 2]), match(true, [3, 1])];
    const won = resolveSeasonOutlook({ ...base, fixtures: [...wins, ...ahead] }).forecast!;
    expect(won.costs).toBe(22_000);
    expect(won.pace!).toBeGreaterThan(won.worst);
    const losses = [match(true, [0, 1]), match(false, [2, 0]), match(true, [1, 3])];
    const lost = resolveSeasonOutlook({ ...base, fixtures: [...losses, ...ahead] }).forecast!;
    expect(lost.pace).toBe(lost.worst);
  });

  it('warns when losing everything leaves wages unpaid, and is silent after the season', () => {
    const poor = resolveSeasonOutlook({ ...base, cash: 0, fixtures: [match(false)] });
    expect(seasonOutlookCopy(poor).text).toContain('zabraknie na pensje');
    const over = resolveSeasonOutlook({ ...base, fixtures: [match(true, [1, 0])] });
    expect(seasonOutlookCopy(over)).toEqual({ season: [], forecast: [], text: null });
    expect(resolveSeasonOutlook({ ...base, fixtures: [] }).groups).toEqual([]);
  });
});
