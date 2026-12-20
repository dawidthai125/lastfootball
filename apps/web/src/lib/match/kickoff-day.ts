import { gameDateString, gameMinutesOfDay } from '@/lib/fixtures/played-unlock';

const CARRY_OVER_MINUTES = 45;

/**
 * Squad energy depends on the day (rest). A match watched over Polish midnight is replayed
 * with the day it started on; at any other time the claim is ignored.
 */
export function kickoffDay(claimed: unknown, now: Date = new Date()): string {
  const today = gameDateString(now);
  if (typeof claimed !== 'string' || claimed === today) return today;
  const minutes = gameMinutesOfDay(now);
  const yesterday = gameDateString(new Date(now.getTime() - 86_400_000));
  return claimed === yesterday && minutes < CARRY_OVER_MINUTES ? yesterday : today;
}
