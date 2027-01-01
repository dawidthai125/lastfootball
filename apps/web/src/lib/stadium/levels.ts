import { TRAINING_THIN } from '@/lib/training/types';

/**
 * Pure stadium upgrade math. A parent wires this into UI, cash, and the match.
 * No persistence and no match-engine calls.
 */

export const STADIUM_MAX_LEVEL = 3;

export type StadiumPart = 'stands' | 'pitch' | 'training_center';

export type StadiumLevels = {
  readonly stands: number;
  readonly pitch: number;
  readonly trainingCenter: number;
};

export type AttendanceBand = 'quiet' | 'steady' | 'lively' | 'unknown';

/** Cost to leave this level. Index 0..2 is the price of the next level. Index 3 unused. */
export const STADIUM_UPGRADE_COST = {
  stands: [40_000, 80_000, 140_000, 0],
  pitch: [25_000, 50_000, 90_000, 0],
  training_center: [30_000, 60_000, 100_000, 0],
} as const;

/** Steady home gate. Each step repays its cost in about 1.7 to 2.4 seasons (GDD §26.8). */
const TICKET_BASE_EUR = [1_500, 3_500, 7_000, 12_000] as const;

const HOME_PITCH_BONUS = [0, 1, 2, 3] as const;

/** Level 0 keeps today's session cap. Each next level adds 1. Not +skill per player. */
const TRAINING_SESSION_CAP = [
  TRAINING_THIN.SKILL_UP_MAX_PER_SESSION,
  TRAINING_THIN.SKILL_UP_MAX_PER_SESSION + 1,
  TRAINING_THIN.SKILL_UP_MAX_PER_SESSION + 2,
  TRAINING_THIN.SKILL_UP_MAX_PER_SESSION + 3,
] as const;

/** Seats the player reads. Level 0 stays the starter ground. */
const STANDS_SEATS = [4_200, 7_200, 11_000, 16_000] as const;

/** Extra margin around the grass so the stands have room. Level 0 adds none. */
const STAND_INSET = [0, 8, 14, 20] as const;

/** Darker mowing bands. Level 0 keeps the plain grass. */
const PITCH_STRIPES = [0, 3, 4, 5] as const;

const STANDS_LOOK = [
  'Trybuny startowe',
  'Trybuny większe',
  'Trybuny pełne',
  'Trybuny kryte',
] as const;

const PITCH_LOOK = ['Murawa zwykła', 'Murawa równa', 'Murawa gęsta', 'Murawa turniejowa'] as const;

const CENTER_LOOK = [
  'Boisko treningowe',
  'Ośrodek mały',
  'Ośrodek pełny',
  'Ośrodek kadry',
] as const;

type LevelTable = readonly [number, number, number, number];
type LabelTable = readonly [string, string, string, string];

/** Truncate, then fold negatives to 0 and anything above the cap to max. */
function clampStadiumLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  const truncated = Math.trunc(level);
  if (truncated < 0) return 0;
  if (truncated > STADIUM_MAX_LEVEL) return STADIUM_MAX_LEVEL;
  return truncated;
}

function valueAt(table: LevelTable, level: number): number {
  const index = clampStadiumLevel(level);
  return table[index] ?? table[0];
}

function labelAt(table: LabelTable, level: number): string {
  const index = clampStadiumLevel(level);
  return table[index] ?? table[0];
}

function isStadiumPart(part: string): part is StadiumPart {
  return part === 'stands' || part === 'pitch' || part === 'training_center';
}

function levelOf(levels: StadiumLevels, part: StadiumPart): number {
  if (part === 'stands') return levels.stands;
  if (part === 'pitch') return levels.pitch;
  return levels.trainingCenter;
}

function withUpgradedPart(
  levels: StadiumLevels,
  part: StadiumPart,
  nextLevel: number,
): StadiumLevels {
  return {
    stands: part === 'stands' ? nextLevel : levels.stands,
    pitch: part === 'pitch' ? nextLevel : levels.pitch,
    trainingCenter: part === 'training_center' ? nextLevel : levels.trainingCenter,
  };
}

function attendanceMultiplier(attendance: AttendanceBand): number {
  if (attendance === 'quiet') return 0.6;
  if (attendance === 'steady') return 1;
  if (attendance === 'lively') return 1.4;
  if (attendance === 'unknown') return 0.8;
  return 0.8;
}

/** Fresh stadium: stands, pitch, and training center all at 0. */
export function emptyStadiumLevels(): StadiumLevels {
  return { stands: 0, pitch: 0, trainingCenter: 0 };
}

export function upgradePart(input: {
  readonly levels: StadiumLevels;
  readonly part: StadiumPart;
  readonly cash: number;
}):
  | { ok: true; levels: StadiumLevels; cost: number; cashAfter: number }
  | { ok: false; reason: 'max' | 'cash' | 'part' } {
  const part = input.part as string;
  if (!isStadiumPart(part)) {
    return { ok: false, reason: 'part' };
  }

  const level = clampStadiumLevel(levelOf(input.levels, part));
  if (level >= STADIUM_MAX_LEVEL) {
    return { ok: false, reason: 'max' };
  }

  const cost = STADIUM_UPGRADE_COST[part][level];
  if (cost == null) {
    return { ok: false, reason: 'max' };
  }
  if (!(input.cash >= cost)) {
    return { ok: false, reason: 'cash' };
  }

  const cashAfter = input.cash - cost;
  return {
    ok: true,
    levels: withUpgradedPart(input.levels, part, level + 1),
    cost,
    cashAfter,
  };
}

/** Whole EUR for one home match. */
export function ticketIncome(input: {
  readonly standsLevel: number;
  readonly attendance: AttendanceBand;
  /** Percent of the usual gate, from the ticket price. */
  readonly pricePercent?: number;
}): number {
  const base = valueAt(TICKET_BASE_EUR, input.standsLevel);
  return Math.max(
    0,
    Math.round((base * attendanceMultiplier(input.attendance) * (input.pricePercent ?? 100)) / 100),
  );
}

/**
 * Small integer added only on the home side.
 * Both viewers of a shared match must pass the home side's pitch level, not "our" side.
 */
export function homePitchBonus(pitchLevel: number): number {
  return valueAt(HOME_PITCH_BONUS, pitchLevel);
}

/**
 * How many players may gain skill in one session.
 * Level 0 keeps TRAINING_THIN.SKILL_UP_MAX_PER_SESSION. Each further level adds 1.
 * Does not change +1 skill per player.
 */
export function trainingSessionCap(centerLevel: number): number {
  return valueAt(TRAINING_SESSION_CAP, centerLevel);
}

/** Seat capacity of the ground. Level 0 is the starter stadium. */
export function stadiumSeats(standsLevel: number): number {
  return valueAt(STANDS_SEATS, standsLevel);
}

/** "4 200" */
export function formatSeats(seats: number): string {
  return String(seats).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** "4 200 miejsc" at level 0, then the bigger grounds. */
export function stadiumSeatLabel(standsLevel: number): string {
  return `${formatSeats(stadiumSeats(standsLevel))} miejsc`;
}

/** Pixels the live picture keeps outside the grass for the stands. */
export function standInset(standsLevel: number): number {
  return valueAt(STAND_INSET, standsLevel);
}

/** How many mowing bands the live grass draws. Zero leaves the grass plain. */
export function pitchStripeCount(pitchLevel: number): number {
  return valueAt(PITCH_STRIPES, pitchLevel);
}

/** A roof line only on the covered stand. */
export function standHasRoof(standsLevel: number): boolean {
  return clampStadiumLevel(standsLevel) >= 3;
}

export type StandCrowd = 'none' | 'sparse' | 'full' | 'covered';

/** How the live picture and the stadium card dress the stands. Level 0 stays bare. */
export type StandDress = {
  readonly rows: number;
  readonly crowd: StandCrowd;
  readonly roof: boolean;
  readonly lights: boolean;
};

export function standDress(level: number): StandDress {
  const n = clampStadiumLevel(level);
  if (n <= 0) return { rows: 0, crowd: 'none', roof: false, lights: false };
  if (n === 1) return { rows: 2, crowd: 'sparse', roof: false, lights: false };
  if (n === 2) return { rows: 3, crowd: 'full', roof: false, lights: true };
  return { rows: 4, crowd: 'covered', roof: true, lights: true };
}

/** Player-facing Polish labels. Plain words only — no tokens, no cards. */
export function stadiumLook(levels: StadiumLevels): {
  readonly stands: string;
  readonly pitch: string;
  readonly center: string;
} {
  return {
    stands: labelAt(STANDS_LOOK, levels.stands),
    pitch: labelAt(PITCH_LOOK, levels.pitch),
    center: labelAt(CENTER_LOOK, levels.trainingCenter),
  };
}
