import type { Club, Match, Player, Training } from './types';

/** `Intl` differs between phones, so the spaces are put in by hand. */
export function money(value: number): string {
  const digits = String(Math.abs(Math.round(value))).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return `${value < 0 ? '−' : ''}${digits}\u00a0€`;
}

export function scoreText(match: Match): string | null {
  return match.homeScore === null || match.awayScore === null
    ? null
    : `${match.homeScore}:${match.awayScore}`;
}

export function sides(match: Match, club: Club): readonly [string, string] {
  return match.isHome ? [club.name, match.opponent.name] : [match.opponent.name, club.name];
}

export type Outcome = 'win' | 'draw' | 'loss';

export function outcomeOf(home: number, away: number, isHome: boolean): Outcome {
  if (home === away) return 'draw';
  return home > away === isHome ? 'win' : 'loss';
}

export const OUTCOME_LABEL: Readonly<Record<Outcome, string>> = {
  win: 'Wygrana',
  draw: 'Remis',
  loss: 'Porażka',
};

/** 1 mecz, 2 mecze, 5 meczów, 12 meczów, 22 mecze. */
export function matchesWord(count: number): string {
  if (count === 1) return 'mecz';
  const few = count % 10 >= 2 && count % 10 <= 4 && !(count % 100 >= 12 && count % 100 <= 14);
  return few ? 'mecze' : 'meczów';
}

export function playerNote(player: Player): string | null {
  const left = (count: number) => (count > 0 ? ` (${count} ${matchesWord(count)})` : '');
  if (player.onLoan) return 'Wypożyczony';
  if (player.status === 'INJURED') return `Kontuzja${left(player.injuryMatches)}`;
  if (player.status === 'SUSPENDED') return `Zawieszony${left(player.suspensionMatches)}`;
  if (player.status === 'TIRED') return 'Zmęczony';
  return null;
}

export function trainingLock(training: Training): string | null {
  if (training.canTrain) return null;
  if (training.lockReason === 'already_trained_today') {
    return 'Dzisiejszy trening już za wami. Wróć jutro.';
  }
  if (training.lockReason === 'not_unlocked') {
    const left = Math.max(training.playedRequired - training.playedCount, 1);
    return `Trening otworzy się po ${training.playedRequired} meczach ligowych. Brakuje: ${left}.`;
  }
  return 'Trening jest teraz niedostępny.';
}
