/**
 * Shared unlock gate: modules unlock after N league fixtures played.
 * Pure — used by Transfers, Training, and future domains (ZERO DUPLICATE).
 */

/** Whether played fixture count meets an unlock threshold. */
export function hasPlayedUnlock(playedCount: number, threshold: number): boolean {
  return playedCount >= threshold;
}

/** League matches in one season. A season only ends when all of them are played. */
const SEASON_LEAGUE_MATCHES = 22;

/**
 * Matches that count toward an unlock. A new season clears the fixtures, so the closed
 * seasons are added back: what the club unlocked once stays unlocked.
 */
export function unlockPlayedCount(playedThisSeason: number, seasonNumber: number): number {
  const closed = Number.isFinite(seasonNumber) ? Math.max(0, Math.trunc(seasonNumber) - 1) : 0;
  return playedThisSeason + closed * SEASON_LEAGUE_MATCHES;
}

/** Count fixtures with status `played` in an already-loaded list. */
export function countPlayedInList(fixtures: readonly { readonly status: string }[]): number {
  let n = 0;
  for (const f of fixtures) {
    if (f.status === 'played') n += 1;
  }
  return n;
}

/** Time zone of the game calendar: daily limits reset at Polish midnight. */
export const GAME_TIME_ZONE = 'Europe/Warsaw';

const GAME_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: GAME_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function gameParts(date: Date): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of GAME_PARTS.formatToParts(date)) out[part.type] = part.value;
  return out;
}

/** Game calendar day `YYYY-MM-DD` in Polish time (training, energy, academy day slot). */
export function gameDateString(date: Date = new Date()): string {
  const p = gameParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Minutes since Polish midnight. */
export function gameMinutesOfDay(date: Date = new Date()): number {
  const p = gameParts(date);
  return Number(p.hour) * 60 + Number(p.minute);
}
