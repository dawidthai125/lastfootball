import type { ClubMatch } from '@/lib/stats/records';
import type { PlayerLine } from '@/lib/stats/totals';

export type ReportLine = {
  readonly label: string;
  readonly played: number;
  readonly won: number;
  readonly drawn: number;
  readonly lost: number;
  readonly scored: number;
  readonly conceded: number;
  readonly cleanSheets: number;
  readonly blanks: number;
  /** Points per match, two decimals. */
  readonly perMatch: string;
};

export type TeamReport = {
  readonly lines: readonly ReportLine[];
  /** Last ten, oldest first: W, R, P. */
  readonly form: string;
  readonly bestWin: string | null;
  readonly worstLoss: string | null;
  /** Share of team goals with the player's goal or assist. */
  readonly shares: readonly {
    readonly playerId: string;
    readonly name: string;
    readonly percent: number;
    readonly perMatch: string;
  }[];
};

const decimal = (value: number) => value.toFixed(2).replace('.', ',');

function line(label: string, matches: readonly ClubMatch[]): ReportLine {
  const count = (test: (m: ClubMatch) => boolean) => matches.filter(test).length;
  const won = count((m) => m.ours > m.theirs);
  const drawn = count((m) => m.ours === m.theirs);
  return {
    label,
    played: matches.length,
    won,
    drawn,
    lost: matches.length - won - drawn,
    scored: matches.reduce((sum, m) => sum + m.ours, 0),
    conceded: matches.reduce((sum, m) => sum + m.theirs, 0),
    cleanSheets: count((m) => m.theirs === 0),
    blanks: count((m) => m.ours === 0),
    perMatch: matches.length ? decimal((won * 3 + drawn) / matches.length) : '0,00',
  };
}

/** Report of Menedżer Plus: only numbers the club already has, put together. */
export function resolveTeamReport(
  all: readonly ClubMatch[],
  season: number,
  players: readonly PlayerLine[],
): TeamReport {
  const matches = all
    .filter((m) => m.season === season && m.competition !== 'challenge')
    .sort((a, b) => b.playedAt.localeCompare(a.playedAt));
  const gap = (m: ClubMatch) => m.ours - m.theirs;
  const byGap = [...matches].sort((a, b) => gap(b) - gap(a) || b.ours - a.ours);
  const best = byGap[0];
  const worst = byGap.at(-1);
  const text = (m: ClubMatch) => `${m.ours}:${m.theirs} z ${m.opponent}`;
  const goals = matches.reduce((sum, m) => sum + m.ours, 0);
  return {
    lines: [
      line('Razem', matches),
      line(
        'U siebie',
        matches.filter((m) => m.home === true),
      ),
      line(
        'Na wyjeździe',
        matches.filter((m) => m.home === false),
      ),
    ],
    form: matches
      .slice(0, 10)
      .reverse()
      .map((m) => (gap(m) > 0 ? 'W' : gap(m) < 0 ? 'P' : 'R'))
      .join(' '),
    bestWin: best && gap(best) > 0 ? text(best) : null,
    worstLoss: worst && gap(worst) < 0 ? text(worst) : null,
    shares: players
      .filter((p) => p.goals + p.assists > 0)
      .map((p) => ({
        playerId: p.playerId,
        name: p.name,
        percent: goals ? Math.min(100, Math.round(((p.goals + p.assists) / goals) * 100)) : 0,
        perMatch: decimal((p.goals + p.assists) / Math.max(1, p.matches)),
      }))
      .sort((a, b) => b.percent - a.percent || b.perMatch.localeCompare(a.perMatch))
      .slice(0, 8),
  };
}
