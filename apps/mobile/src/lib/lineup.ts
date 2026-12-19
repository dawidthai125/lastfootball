import type { Player } from './types';

export const LINEUP_SIZE = 11;

/** Only a hint for the screen. The server checks every rule again when it saves. */
export function canStart(player: Player): boolean {
  return !player.onLoan && (player.status === 'READY' || player.status === 'TIRED');
}

export function startersOf(players: readonly Player[]): ReadonlySet<string> {
  return new Set(players.filter((p) => p.starter).map((p) => p.id));
}

/** A player who cannot play may leave the eleven, but not enter it. Nobody enters a full eleven. */
export function toggleStarter(chosen: ReadonlySet<string>, player: Player): ReadonlySet<string> {
  const next = new Set(chosen);
  if (next.delete(player.id)) return next;
  if (!canStart(player) || next.size >= LINEUP_SIZE) return chosen;
  return next.add(player.id);
}

export function sameLineup(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((id) => b.has(id));
}
