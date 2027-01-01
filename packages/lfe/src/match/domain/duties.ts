import type { PitchRole } from './ids';
import type { Player } from './player';

/** What one player does for his team beyond his position. Gains are paid for with a cost. */
export interface DutyEffect {
  /** Share of attacks gained or lost. */
  readonly attack: number;
  /** Share of chances turned into goals. */
  readonly finish: number;
  /** Points of possession. */
  readonly hold: number;
  /** How much more open the team is at the back. Below zero = safer. */
  readonly risk: number;
}

type SkillKey = keyof Player['skills'];

interface Duty {
  readonly roles: readonly PitchRole[];
  /** The better he is at these, the more the duty gives. */
  readonly skills: readonly [SkillKey, SkillKey];
  readonly effect: Partial<DutyEffect>;
  /** His share of the shots and of the last passes. */
  readonly shots?: number;
  readonly assists?: number;
}

const FULL_BACKS = ['RB', 'LB', 'RWB', 'LWB'] as const;
const MIDDLE = ['CM', 'CDM', 'CAM'] as const;
const WINGS = ['RM', 'LM', 'RW', 'LW'] as const;
const FRONT = ['ST', 'CF'] as const;

export const PLAYER_DUTIES = {
  'gk-sweep': {
    roles: ['GK'],
    skills: ['shortPassing', 'composure'],
    effect: { hold: 0.006, risk: 0.006 },
  },
  'cb-stop': {
    roles: ['CB'],
    skills: ['tackling', 'marking'],
    effect: { hold: -0.003, risk: -0.014 },
  },
  'cb-build': {
    roles: ['CB'],
    skills: ['shortPassing', 'composure'],
    effect: { hold: 0.007, risk: 0.007 },
  },
  'fb-up': {
    roles: FULL_BACKS,
    skills: ['crossing', 'dribbling'],
    effect: { attack: 0.018, risk: 0.014 },
    assists: 1.5,
  },
  'fb-stay': {
    roles: FULL_BACKS,
    skills: ['marking', 'tackling'],
    effect: { attack: -0.01, risk: -0.014 },
    assists: 0.6,
  },
  'mf-win': {
    roles: MIDDLE,
    skills: ['tackling', 'positioning'],
    effect: { attack: -0.007, risk: -0.017 },
    shots: 0.6,
  },
  'mf-play': {
    roles: MIDDLE,
    skills: ['shortPassing', 'vision'],
    effect: { attack: 0.008, hold: 0.01, risk: 0.01 },
    assists: 1.5,
  },
  'mf-box': {
    roles: MIDDLE,
    skills: ['finishing', 'positioning'],
    effect: { attack: 0.014, risk: 0.009 },
    shots: 1.5,
  },
  'w-cross': {
    roles: WINGS,
    skills: ['crossing', 'dribbling'],
    effect: { attack: 0.016, finish: -0.006 },
    shots: 0.7,
    assists: 1.5,
  },
  'w-in': {
    roles: WINGS,
    skills: ['finishing', 'dribbling'],
    effect: { attack: -0.004, finish: 0.016 },
    shots: 1.6,
    assists: 0.8,
  },
  'st-box': {
    roles: FRONT,
    skills: ['finishing', 'composure'],
    effect: { finish: 0.018, hold: -0.005 },
    shots: 1.3,
    assists: 0.6,
  },
  'st-target': {
    roles: FRONT,
    skills: ['heading', 'ballControl'],
    effect: { attack: 0.015, finish: -0.005 },
    assists: 1.3,
  },
  'st-false': {
    roles: FRONT,
    skills: ['shortPassing', 'vision'],
    effect: { attack: 0.005, hold: 0.011, finish: -0.008 },
    shots: 0.7,
    assists: 1.7,
  },
} as const satisfies Readonly<Record<string, Duty>>;

export type PlayerDutyId = keyof typeof PLAYER_DUTIES;

export function dutyById(id: string | undefined): Duty | null {
  return id !== undefined && Object.hasOwn(PLAYER_DUTIES, id)
    ? PLAYER_DUTIES[id as PlayerDutyId]
    : null;
}

/** The duty, when it can be done from this place on the pitch. */
export function dutyAt(id: string | undefined, role: PitchRole): Duty | null {
  const duty = dutyById(id);
  return duty?.roles.includes(role) ? duty : null;
}

/** 0 = nothing of it works … 1.6 = made for it. Measured against his own average. */
export function dutyFit(id: string, player: Player): number {
  const duty = dutyById(id);
  if (!duty) return 0;
  const s = player.skills;
  const own =
    (s.finishing + s.ballControl + s.shortPassing + s.tackling + s.composure + s.positioning) / 6;
  const needed = (s[duty.skills[0]] + s[duty.skills[1]]) / 2;
  return Math.max(0, Math.min(1.6, 1 + (needed - own) / 15));
}

/** Gains grow with the fit; the cost is always paid in full. */
export function dutyEffect(id: string, role: PitchRole, player: Player): DutyEffect | null {
  const duty = dutyAt(id, role);
  if (!duty) return null;
  const fit = dutyFit(id, player);
  const { attack = 0, finish = 0, hold = 0, risk = 0 } = duty.effect;
  const gain = (value: number) => (value > 0 ? value * fit : value);
  return {
    attack: gain(attack),
    finish: gain(finish),
    hold: gain(hold),
    risk: risk < 0 ? risk * fit : risk,
  };
}
