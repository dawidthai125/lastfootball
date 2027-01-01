import type { FormationCode } from '@lastfootball/domain';

import type { PitchPoint, PitchRole } from './ids';

export type { FormationCode };

/**
 * One nominal slot in a formation template (relative pitch coords 0–1).
 * x: 0 = own goal line … 1 = opponent goal line (attacking direction).
 * y: 0 = left touchline … 1 = right touchline.
 */
export interface FormationSlot {
  readonly slotIndex: number;
  readonly role: PitchRole;
  readonly anchor: PitchPoint;
}

export interface Formation {
  readonly code: FormationCode;
  readonly name: string;
  readonly slots: readonly FormationSlot[];
}

/** Minimal built-in templates — geometry only, no tactics AI. */
export const FORMATION_442: Formation = Object.freeze({
  code: '4-4-2',
  name: '4-4-2',
  slots: Object.freeze([
    Object.freeze({ slotIndex: 0, role: 'GK', anchor: Object.freeze({ x: 0.05, y: 0.5 }) }),
    Object.freeze({ slotIndex: 1, role: 'RB', anchor: Object.freeze({ x: 0.2, y: 0.85 }) }),
    Object.freeze({ slotIndex: 2, role: 'CB', anchor: Object.freeze({ x: 0.18, y: 0.62 }) }),
    Object.freeze({ slotIndex: 3, role: 'CB', anchor: Object.freeze({ x: 0.18, y: 0.38 }) }),
    Object.freeze({ slotIndex: 4, role: 'LB', anchor: Object.freeze({ x: 0.2, y: 0.15 }) }),
    Object.freeze({ slotIndex: 5, role: 'RM', anchor: Object.freeze({ x: 0.5, y: 0.85 }) }),
    Object.freeze({ slotIndex: 6, role: 'CM', anchor: Object.freeze({ x: 0.48, y: 0.62 }) }),
    Object.freeze({ slotIndex: 7, role: 'CM', anchor: Object.freeze({ x: 0.48, y: 0.38 }) }),
    Object.freeze({ slotIndex: 8, role: 'LM', anchor: Object.freeze({ x: 0.5, y: 0.15 }) }),
    Object.freeze({ slotIndex: 9, role: 'ST', anchor: Object.freeze({ x: 0.78, y: 0.58 }) }),
    Object.freeze({ slotIndex: 10, role: 'ST', anchor: Object.freeze({ x: 0.78, y: 0.42 }) }),
  ]),
});

export const FORMATION_433: Formation = Object.freeze({
  code: '4-3-3',
  name: '4-3-3',
  slots: Object.freeze([
    Object.freeze({ slotIndex: 0, role: 'GK', anchor: Object.freeze({ x: 0.05, y: 0.5 }) }),
    Object.freeze({ slotIndex: 1, role: 'RB', anchor: Object.freeze({ x: 0.2, y: 0.85 }) }),
    Object.freeze({ slotIndex: 2, role: 'CB', anchor: Object.freeze({ x: 0.18, y: 0.62 }) }),
    Object.freeze({ slotIndex: 3, role: 'CB', anchor: Object.freeze({ x: 0.18, y: 0.38 }) }),
    Object.freeze({ slotIndex: 4, role: 'LB', anchor: Object.freeze({ x: 0.2, y: 0.15 }) }),
    Object.freeze({ slotIndex: 5, role: 'CDM', anchor: Object.freeze({ x: 0.4, y: 0.5 }) }),
    Object.freeze({ slotIndex: 6, role: 'CM', anchor: Object.freeze({ x: 0.52, y: 0.68 }) }),
    Object.freeze({ slotIndex: 7, role: 'CM', anchor: Object.freeze({ x: 0.52, y: 0.32 }) }),
    Object.freeze({ slotIndex: 8, role: 'RW', anchor: Object.freeze({ x: 0.78, y: 0.82 }) }),
    Object.freeze({ slotIndex: 9, role: 'ST', anchor: Object.freeze({ x: 0.82, y: 0.5 }) }),
    Object.freeze({ slotIndex: 10, role: 'LW', anchor: Object.freeze({ x: 0.78, y: 0.18 }) }),
  ]),
});

export const FORMATION_4231: Formation = Object.freeze({
  code: '4-2-3-1',
  name: '4-2-3-1',
  slots: Object.freeze([
    Object.freeze({ slotIndex: 0, role: 'GK', anchor: Object.freeze({ x: 0.05, y: 0.5 }) }),
    Object.freeze({ slotIndex: 1, role: 'RB', anchor: Object.freeze({ x: 0.2, y: 0.85 }) }),
    Object.freeze({ slotIndex: 2, role: 'CB', anchor: Object.freeze({ x: 0.18, y: 0.62 }) }),
    Object.freeze({ slotIndex: 3, role: 'CB', anchor: Object.freeze({ x: 0.18, y: 0.38 }) }),
    Object.freeze({ slotIndex: 4, role: 'LB', anchor: Object.freeze({ x: 0.2, y: 0.15 }) }),
    Object.freeze({ slotIndex: 5, role: 'CDM', anchor: Object.freeze({ x: 0.4, y: 0.6 }) }),
    Object.freeze({ slotIndex: 6, role: 'CDM', anchor: Object.freeze({ x: 0.4, y: 0.4 }) }),
    Object.freeze({ slotIndex: 7, role: 'RW', anchor: Object.freeze({ x: 0.64, y: 0.84 }) }),
    Object.freeze({ slotIndex: 8, role: 'CAM', anchor: Object.freeze({ x: 0.62, y: 0.5 }) }),
    Object.freeze({ slotIndex: 9, role: 'LW', anchor: Object.freeze({ x: 0.64, y: 0.16 }) }),
    Object.freeze({ slotIndex: 10, role: 'ST', anchor: Object.freeze({ x: 0.82, y: 0.5 }) }),
  ]),
});

export const FORMATION_352: Formation = Object.freeze({
  code: '3-5-2',
  name: '3-5-2',
  slots: Object.freeze([
    Object.freeze({ slotIndex: 0, role: 'GK', anchor: Object.freeze({ x: 0.05, y: 0.5 }) }),
    Object.freeze({ slotIndex: 1, role: 'CB', anchor: Object.freeze({ x: 0.18, y: 0.7 }) }),
    Object.freeze({ slotIndex: 2, role: 'CB', anchor: Object.freeze({ x: 0.17, y: 0.5 }) }),
    Object.freeze({ slotIndex: 3, role: 'CB', anchor: Object.freeze({ x: 0.18, y: 0.3 }) }),
    Object.freeze({ slotIndex: 4, role: 'RWB', anchor: Object.freeze({ x: 0.46, y: 0.88 }) }),
    Object.freeze({ slotIndex: 5, role: 'CM', anchor: Object.freeze({ x: 0.48, y: 0.66 }) }),
    Object.freeze({ slotIndex: 6, role: 'CDM', anchor: Object.freeze({ x: 0.4, y: 0.5 }) }),
    Object.freeze({ slotIndex: 7, role: 'CM', anchor: Object.freeze({ x: 0.48, y: 0.34 }) }),
    Object.freeze({ slotIndex: 8, role: 'LWB', anchor: Object.freeze({ x: 0.46, y: 0.12 }) }),
    Object.freeze({ slotIndex: 9, role: 'ST', anchor: Object.freeze({ x: 0.78, y: 0.58 }) }),
    Object.freeze({ slotIndex: 10, role: 'ST', anchor: Object.freeze({ x: 0.78, y: 0.42 }) }),
  ]),
});

export const FORMATION_532: Formation = Object.freeze({
  code: '5-3-2',
  name: '5-3-2',
  slots: Object.freeze([
    Object.freeze({ slotIndex: 0, role: 'GK', anchor: Object.freeze({ x: 0.05, y: 0.5 }) }),
    Object.freeze({ slotIndex: 1, role: 'RWB', anchor: Object.freeze({ x: 0.24, y: 0.88 }) }),
    Object.freeze({ slotIndex: 2, role: 'CB', anchor: Object.freeze({ x: 0.17, y: 0.68 }) }),
    Object.freeze({ slotIndex: 3, role: 'CB', anchor: Object.freeze({ x: 0.16, y: 0.5 }) }),
    Object.freeze({ slotIndex: 4, role: 'CB', anchor: Object.freeze({ x: 0.17, y: 0.32 }) }),
    Object.freeze({ slotIndex: 5, role: 'LWB', anchor: Object.freeze({ x: 0.24, y: 0.12 }) }),
    Object.freeze({ slotIndex: 6, role: 'CM', anchor: Object.freeze({ x: 0.46, y: 0.68 }) }),
    Object.freeze({ slotIndex: 7, role: 'CDM', anchor: Object.freeze({ x: 0.4, y: 0.5 }) }),
    Object.freeze({ slotIndex: 8, role: 'CM', anchor: Object.freeze({ x: 0.46, y: 0.32 }) }),
    Object.freeze({ slotIndex: 9, role: 'ST', anchor: Object.freeze({ x: 0.78, y: 0.58 }) }),
    Object.freeze({ slotIndex: 10, role: 'ST', anchor: Object.freeze({ x: 0.78, y: 0.42 }) }),
  ]),
});

/** Every shape a manager can choose. */
export const FORMATION_CODES = [
  '4-4-2',
  '4-3-3',
  '4-2-3-1',
  '3-5-2',
  '5-3-2',
] as const satisfies readonly FormationCode[];

export function formationByCode(code: FormationCode): Formation {
  switch (code) {
    case '4-3-3':
      return FORMATION_433;
    case '4-2-3-1':
      return FORMATION_4231;
    case '3-5-2':
      return FORMATION_352;
    case '5-3-2':
      return FORMATION_532;
    case '4-4-2':
    default:
      return FORMATION_442;
  }
}
