import { randomInt } from 'node:crypto';

/** Server only. Drawn once, when the line-up closes, and stored with the match. */
export function newMatchSeed(): number {
  return randomInt(2 ** 32);
}
