import { describe, expect, it } from 'vitest';

import { resolveOpponentXi } from '@/lib/fixtures/create-session';
import type { FixtureDto } from '@/lib/fixtures/types';
import { planClubFixtures } from '@/lib/fixtures/plan-fixtures';
import { resolveRivalReport, rivalReportLines } from '@/lib/match/rival-report';
import { aiTactic } from '@/lib/tactics/club-tactic';

const club = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Nasz Klub',
  shortName: 'NAS',
  leagueTier: 'iv' as const,
  seasonNumber: 1,
};
const plan = planClubFixtures(club.id).map(
  (p, i) =>
    ({
      id: `f${i}`,
      clubId: club.id,
      matchday: p.matchday,
      competition: 'league',
      opponentClubId: p.opponentClubId,
      opponent: { id: p.opponentClubId, name: 'Rywal', shortName: 'RYW' },
      isHome: p.isHome,
      status: i < 12 ? 'played' : 'upcoming',
      homeScore: i < 12 ? 2 : null,
      awayScore: i < 12 ? 0 : null,
      playedAt: i < 12 ? '2027-01-01T10:00:00Z' : null,
    }) as unknown as FixtureDto,
);
const ours = [
  { role: 'GK', skill: 50 },
  { role: 'CB', skill: 60 },
  { role: 'LB', skill: 41 },
  { role: 'CM', skill: 55 },
  { role: 'ST', skill: 70 },
];

describe('resolveRivalReport', () => {
  const next = plan[12]!;
  const report = resolveRivalReport(club, next, plan, ours)!;

  it('describes the team and the shape that the match itself uses', () => {
    const xi = resolveOpponentXi(club, next);
    expect(report.formation).toBe(aiTactic(next.opponentClubId).formation);
    expect(report.star).toContain(String(Math.max(...xi.map((p) => p.skill ?? 0))));
    expect(report.lines[0]!.theirs).toBe(xi[0]!.skill);
    expect(report.lines.map((l) => l.ours)).toEqual([50, 51, 55, 70]);
  });

  it('counts five last league results, ours against him included', () => {
    expect(report.form).toMatch(/^[WRP]( [WRP]){4}$/);
    const first = plan.slice(0, 1);
    const once = resolveRivalReport(
      club,
      { ...next, opponentClubId: first[0]!.opponentClubId },
      first,
      ours,
    );
    expect(once?.form).toBe(first[0]!.isHome ? 'P' : 'W');
  });

  it('has no table or form before the first match, in the cup, and none for a human rival', () => {
    expect(resolveRivalReport(club, next, [], ours)).toMatchObject({ table: null, form: null });
    expect(resolveRivalReport(club, { ...next, competition: 'cup' }, plan, ours)?.table).toBeNull();
    expect(resolveRivalReport(club, { ...next, competition: 'challenge' }, plan, ours)).toBeNull();
    expect(resolveRivalReport(club, { ...next, competition: 'human' }, plan, ours)).toBeNull();
  });

  it('fits three short lines', () => {
    const lines = rivalReportLines(report);
    expect(lines).toHaveLength(3);
    expect(lines[1]).toMatch(/^Bramka 50:\d+ · Obrona 51:\d+ · Pomoc 55:\d+ · Atak 70:\d+$/);
  });
});
