/** How good the whole staff is. Better people cost money once and a wage with every match (D173). */
export const STAFF_LEVELS = [1, 2, 3] as const;
export type StaffLevel = (typeof STAFF_LEVELS)[number];

type StaffSpec = {
  readonly label: string;
  /** EUR once, when the club moves up to this level. */
  readonly fee: number;
  /** EUR with every match that pays wages. */
  readonly pay: number;
  /** More players who can grow in one team training. */
  readonly extraGrowth: number;
  /** More matches off every injury, on top of the physio. */
  readonly injuryCut: number;
  readonly effect: string;
};

const SPEC: Readonly<Record<StaffLevel, StaffSpec>> = {
  1: {
    label: 'Podstawowy',
    fee: 0,
    pay: 0,
    extraGrowth: 0,
    injuryCut: 0,
    effect: 'Zwykły trening, bez dodatkowych pensji.',
  },
  2: {
    label: 'Doświadczony',
    fee: 40_000,
    pay: 1_500,
    extraGrowth: 1,
    injuryCut: 0,
    effect: 'Na treningu drużyny może urosnąć 1 zawodnik więcej.',
  },
  3: {
    label: 'Czołowy',
    fee: 120_000,
    pay: 4_000,
    extraGrowth: 2,
    injuryCut: 1,
    effect: 'Na treningu drużyny może urosnąć 2 zawodników więcej, a kontuzje są o mecz krótsze.',
  },
};

export function parseStaffLevel(value: unknown): StaffLevel {
  const level = Number(value);
  return level === 2 || level === 3 ? level : 1;
}

export function staffSpec(level: unknown): StaffSpec {
  return SPEC[parseStaffLevel(level)];
}

/** Added to the wages of the players, so both are paid, or missed, together. */
export function staffPay(level: unknown): number {
  return staffSpec(level).pay;
}

export type StaffMove =
  | { readonly ok: true; readonly level: StaffLevel; readonly fee: number }
  | { readonly ok: false; readonly reason: 'level' | 'cash' };

/** One step up is paid. A step down is free, and the fee does not come back. */
export function moveStaff(input: {
  readonly current: StaffLevel;
  readonly next: unknown;
  readonly cash: number;
}): StaffMove {
  const next = STAFF_LEVELS.find((level) => String(level) === String(input.next));
  if (!next || Math.abs(next - input.current) > 1) return { ok: false, reason: 'level' };
  const fee = next > input.current ? SPEC[next].fee : 0;
  if (fee > 0 && !(input.cash >= fee)) return { ok: false, reason: 'cash' };
  return { ok: true, level: next, fee };
}
