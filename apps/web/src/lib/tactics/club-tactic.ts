import { FORMATION_CODES, PLAYER_DUTIES, type FormationCode } from '@lastfootball/lfe';

import { hashSeed } from '@/lib/match/hash-seed';

export const MENTALITIES = [30, 50, 70] as const;
export type OpeningMentality = (typeof MENTALITIES)[number];

/** How a club starts its matches. Duties belong to players, not to places. */
export type ClubTactic = {
  readonly formation: FormationCode;
  readonly mentality: OpeningMentality;
  /** Player id → duty id. */
  readonly roles: Readonly<Record<string, string>>;
};

export type SavedTactic = { readonly name: string; readonly tactic: ClubTactic };

export const DEFAULT_TACTIC: ClubTactic = { formation: '4-4-2', mentality: 50, roles: {} };

export const FREE_TACTIC_SLOTS = 2;
export const PLUS_TACTIC_SLOTS = 6;
export const TACTIC_NAME_MAX = 24;
const MAX_ROLES = 40;

export function isFormationCode(value: unknown): value is FormationCode {
  return (FORMATION_CODES as readonly unknown[]).includes(value);
}

function objectOf(raw: unknown): Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

/** Untrusted or stored JSON → tactic. What is not understood falls back to the default. */
export function readTactic(raw: unknown): ClubTactic {
  const row = objectOf(raw);
  const roles = Object.entries(objectOf(row.roles))
    .filter(
      (entry): entry is [string, string] =>
        /^[\w-]{1,80}$/.test(entry[0]) &&
        entry[0] !== '__proto__' &&
        typeof entry[1] === 'string' &&
        Object.hasOwn(PLAYER_DUTIES, entry[1]),
    )
    .slice(0, MAX_ROLES);
  return {
    formation: isFormationCode(row.formation) ? row.formation : DEFAULT_TACTIC.formation,
    mentality: MENTALITIES.find((m) => m === row.mentality) ?? DEFAULT_TACTIC.mentality,
    roles: Object.fromEntries(roles),
  };
}

export function cleanTacticName(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\p{C}<>]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TACTIC_NAME_MAX);
}

export function readSavedTactics(raw: unknown): readonly SavedTactic[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const row = objectOf(item);
      return { name: cleanTacticName(row.name), tactic: readTactic(row.tactic) };
    })
    .filter((item) => item.name !== '')
    .slice(0, PLUS_TACTIC_SLOTS);
}

const AI_SHAPES: readonly FormationCode[] = ['4-4-2', '4-3-3', '4-2-3-1', '4-4-2', '3-5-2'];

/** Every computer club has its own shape, the same in each match. */
export function aiTactic(clubId: string): ClubTactic {
  const shape = AI_SHAPES[Math.abs(hashSeed(`shape:${clubId}`)) % AI_SHAPES.length];
  return { ...DEFAULT_TACTIC, formation: shape ?? DEFAULT_TACTIC.formation };
}
