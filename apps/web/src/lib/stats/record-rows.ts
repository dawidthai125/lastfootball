import type { ClubMatch, ClubRecords } from '@/lib/stats/records';
import type { PlayerLine } from '@/lib/stats/totals';

/** First of a list sorted by `value`, or nothing when nobody has any. */
function leader(
  players: readonly PlayerLine[],
  value: (p: PlayerLine) => number,
): PlayerLine | null {
  const best = [...players].sort((a, b) => value(b) - value(a))[0];
  return best && value(best) > 0 ? best : null;
}

function matchLine(match: ClubMatch): string {
  return `${match.ours}:${match.theirs} · ${match.opponent} · sezon ${match.season}`;
}

/** Club records as label and value (D143), the same on the site and on the phone. */
export function recordRows({
  records,
  players,
  bestMatch,
}: {
  readonly records: ClubRecords | null;
  readonly players: readonly PlayerLine[] | null;
  readonly bestMatch: { readonly name: string; readonly goals: number } | null;
}): readonly (readonly [label: string, value: string])[] {
  const rows: [string, string][] = [];
  if (records && records.played > 0) {
    rows.push([
      'Bilans',
      `${records.won} wygr., ${records.drawn} rem., ${records.lost} przegr. · bramki ${records.goalsFor}:${records.goalsAgainst}`,
    ]);
    if (records.biggestWin) rows.push(['Najwyższe zwycięstwo', matchLine(records.biggestWin)]);
    if (records.biggestLoss) rows.push(['Najwyższa porażka', matchLine(records.biggestLoss)]);
    if (records.wildest) rows.push(['Najwięcej goli w meczu', matchLine(records.wildest)]);
    if (records.winStreak > 1) rows.push(['Najdłuższa seria zwycięstw', String(records.winStreak)]);
    if (records.unbeatenStreak > 1) {
      rows.push(['Najdłużej bez porażki', String(records.unbeatenStreak)]);
    }
  }
  const scorer = players && leader(players, (p) => p.goals);
  const helper = players && leader(players, (p) => p.assists);
  const veteran = players && leader(players, (p) => p.matches);
  if (scorer) rows.push(['Najlepszy strzelec', `${scorer.name} · ${scorer.goals}`]);
  if (helper) rows.push(['Najwięcej asyst', `${helper.name} · ${helper.assists}`]);
  if (veteran) rows.push(['Najwięcej meczów', `${veteran.name} · ${veteran.matches}`]);
  if (bestMatch) {
    rows.push(['Najwięcej goli zawodnika w meczu', `${bestMatch.name} · ${bestMatch.goals}`]);
  }
  return rows;
}
