import { lineOf, LINES, type Line } from '@/lib/match/rival-report';
import { resolveCareerPhase } from '@/lib/squad/career-phase';
import type { PlayerRowDto } from '@/lib/squad/types';

/** Players a line needs so that one injury or card does not break the eleven. */
const NEED: Readonly<Record<Line, number>> = { Bramka: 2, Obrona: 6, Pomoc: 6, Atak: 3 };
const NAMES = 5;

export type SquadPlanLine = {
  readonly line: Line;
  readonly count: number;
  readonly age: number;
  readonly skill: number;
  /** The best one, by skill. */
  readonly best: string;
  readonly short: number;
};

export type SquadPlan = {
  readonly lines: readonly SquadPlanLine[];
  /** Contracts that end with this season. */
  readonly ending: string;
  /** Old enough to lose skill when the season ends. */
  readonly fading: string;
  readonly advice: string;
};

const mean = (values: readonly number[]) =>
  values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : 0;

function names(players: readonly PlayerRowDto[]): string {
  if (!players.length) return 'Nikt';
  const shown = players.slice(0, NAMES).map((p) => p.name);
  return players.length > NAMES
    ? `${shown.join(', ')} i jeszcze ${players.length - NAMES}`
    : shown.join(', ');
}

/** Pure: what the senior squad looks like for this season and the next one. Writes nothing. */
export function resolveSquadPlan(rows: readonly PlayerRowDto[], season: number): SquadPlan {
  const seniors = rows
    .filter((p) => !p.academyTrack && p.departedAt == null)
    .sort((a, b) => b.skill - a.skill || a.id.localeCompare(b.id));
  const own = seniors.filter((p) => !p.loanedIn);
  const here = seniors.filter((p) => p.onLoan !== true);
  const lines = LINES.map((line) => {
    const players = here.filter((p) => lineOf(p.role) === line);
    return {
      line,
      count: players.length,
      age: mean(players.map((p) => p.age)),
      skill: mean(players.map((p) => p.skill)),
      best: players[0] ? `${players[0].name} (${players[0].skill})` : 'Nikt',
      short: Math.max(0, NEED[line] - players.length),
    };
  });
  const ending = own.filter((p) => p.contractSeason != null && p.contractSeason <= season);
  const gap = [...lines].sort((a, b) => b.short - a.short)[0];
  const advice =
    gap && gap.short > 0
      ? `Najpierw uzupełnij: ${gap.line.toLowerCase()}. Brakuje ${gap.short} do bezpiecznej kadry.`
      : ending.length
        ? 'Kadra jest pełna. Zdecyduj, komu przedłużyć umowę przed końcem sezonu.'
        : 'Kadra jest pełna i nikomu nie kończy się umowa w tym sezonie.';
  return {
    lines,
    ending: names(ending),
    fading: names(
      own.filter((p) => ['late', 'decline'].includes(resolveCareerPhase({ age: p.age }))),
    ),
    advice,
  };
}
