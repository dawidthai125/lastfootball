import { describe, expect, it } from 'vitest';

import { resolveTeamReport } from '@/lib/stats/report';

const match = (day: number, ours: number, theirs: number, home: boolean, over = {}) => ({
  season: 2,
  competition: 'league',
  opponent: `R${day}`,
  home,
  ours,
  theirs,
  playedAt: `2027-01-0${day}T10:00:00Z`,
  ...over,
});

describe('team report', () => {
  it('counts only this season and skips friendlies', () => {
    const report = resolveTeamReport(
      [
        match(1, 3, 0, true),
        match(2, 1, 1, false),
        match(3, 0, 2, false),
        match(4, 9, 0, true, { competition: 'challenge' }),
        match(5, 9, 0, true, { season: 1 }),
      ],
      2,
      [],
    );
    expect(report.lines[0]).toMatchObject({
      played: 3,
      won: 1,
      drawn: 1,
      lost: 1,
      scored: 4,
      conceded: 3,
      cleanSheets: 1,
      blanks: 1,
      perMatch: '1,33',
    });
    expect(report.lines[2]).toMatchObject({ played: 2, won: 0 });
    expect(report.form).toBe('W R P');
    expect(report.bestWin).toBe('3:0 z R1');
    expect(report.worstLoss).toBe('0:2 z R3');
  });
});
