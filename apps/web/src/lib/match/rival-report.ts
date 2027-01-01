import type { ClubDto } from '@/lib/club/types';
import { resolveOpponentXi } from '@/lib/fixtures/create-session';
import type { FixtureDto } from '@/lib/fixtures/types';
import { resolveLeagueTable } from '@/lib/league/resolve-league-table';
import { planAiMatchesForPlayedWeeks } from '@/lib/league/simulate-ai-results';
import { aiTactic } from '@/lib/tactics/club-tactic';

export const LINES = ['Bramka', 'Obrona', 'Pomoc', 'Atak'] as const;
export type Line = (typeof LINES)[number];

export type RivalReport = {
  readonly name: string;
  readonly formation: string;
  /** Only in a league match. */
  readonly table: string | null;
  /** Last league results, oldest first. */
  readonly form: string | null;
  readonly lines: readonly {
    readonly line: Line;
    readonly ours: number;
    readonly theirs: number;
  }[];
  readonly star: string;
  readonly weakest: Line;
};

type Rated = { readonly role: string; readonly skill?: number };

export function lineOf(role: string): Line {
  if (role === 'GK') return 'Bramka';
  if (['RB', 'LB', 'CB', 'RWB', 'LWB'].includes(role)) return 'Obrona';
  if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(role)) return 'Pomoc';
  return 'Atak';
}

function average(players: readonly Rated[], line: Line): number {
  const skills = players.filter((p) => lineOf(p.role) === line).map((p) => p.skill ?? 0);
  return skills.length ? Math.round(skills.reduce((sum, s) => sum + s, 0) / skills.length) : 0;
}

/** Results of a computer club in our league, in the order of the rounds. */
function leagueForm(
  club: Pick<ClubDto, 'id' | 'leagueTier' | 'seasonNumber'>,
  fixtures: readonly FixtureDto[],
  rivalId: string,
): string | null {
  const played = fixtures
    .filter((f) => f.competition === 'league' && f.status === 'played')
    .sort((a, b) => a.matchday - b.matchday);
  const letter = (ours: number, theirs: number) =>
    ours > theirs ? 'W' : ours < theirs ? 'P' : 'R';
  const out = played.flatMap((fixture) => {
    if (fixture.homeScore == null || fixture.awayScore == null) return [];
    if (fixture.opponentClubId === rivalId) {
      return [
        fixture.isHome
          ? letter(fixture.awayScore, fixture.homeScore)
          : letter(fixture.homeScore, fixture.awayScore),
      ];
    }
    const other = planAiMatchesForPlayedWeeks(club.id, new Set([fixture.matchday]), {
      seasonNumber: club.seasonNumber,
      tier: club.leagueTier,
    }).find((m) => m.homeId === rivalId || m.awayId === rivalId);
    if (!other) return [];
    return [
      other.homeId === rivalId
        ? letter(other.homeScore, other.awayScore)
        : letter(other.awayScore, other.homeScore),
    ];
  });
  return out.length ? out.slice(-5).join(' ') : null;
}

/**
 * What an assistant can tell about the next rival: the very team and shape the match will use.
 * Null for a club of another player: its team is known only in the match.
 */
export function resolveRivalReport(
  club: Pick<ClubDto, 'id' | 'name' | 'shortName' | 'leagueTier' | 'seasonNumber'>,
  fixture: FixtureDto,
  fixtures: readonly FixtureDto[],
  ours: readonly Rated[],
): RivalReport | null {
  if (fixture.competition !== 'league' && fixture.competition !== 'cup') return null;
  const theirs = resolveOpponentXi(club, fixture);
  const lines = LINES.map((line) => ({
    line,
    ours: average(ours, line),
    theirs: average(theirs, line),
  }));
  const best = theirs.reduce((top, p) => ((p.skill ?? 0) > (top.skill ?? 0) ? p : top));
  const weakest = lines
    .slice(1)
    .reduce((low, line) => (line.theirs < low.theirs ? line : low)).line;
  const league = fixture.competition === 'league';
  const row = league
    ? resolveLeagueTable(club, fixtures).rows.find((r) => r.clubId === fixture.opponentClubId)
    : undefined;
  return {
    name: fixture.opponent.name,
    formation: aiTactic(fixture.opponentClubId).formation,
    table: row?.played ? `${row.position}. miejsce, ${row.points} pkt` : null,
    form: league ? leagueForm(club, fixtures, fixture.opponentClubId) : null,
    lines,
    star: `${best.name} (${best.pos}, ${best.skill ?? 0})`,
    weakest,
  };
}

/** Short sentences for a page or a phone without a place for the whole report. */
export function rivalReportLines(report: RivalReport): readonly string[] {
  return [
    [`Ustawienie ${report.formation}`, report.table, report.form && `forma ${report.form}`]
      .filter(Boolean)
      .join(' · '),
    report.lines.map((l) => `${l.line} ${l.ours}:${l.theirs}`).join(' · '),
    `Najlepszy: ${report.star}. Najsłabsza linia: ${report.weakest.toLowerCase()}.`,
  ];
}
