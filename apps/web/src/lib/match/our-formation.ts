import type { FormationCode } from '@lastfootball/lfe';

import { isFormationCode } from '@/lib/tactics/club-tactic';

/** The shape chosen for this match. Anything unknown stays with the club's tactic. */
export function parseOurFormation(
  raw: string | string[] | undefined | null,
  usual: FormationCode = '4-4-2',
): FormationCode {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return isFormationCode(value) ? value : usual;
}

/** The chosen shape travels in the address: it is for this match only. */
export function withShape(path: string, formation: string): string {
  return isFormationCode(formation) ? `${path}?shape=${formation}` : path;
}
