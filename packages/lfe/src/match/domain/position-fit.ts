import type { PitchRole } from './ids';

/** Exact role first, then these neighbours, then whoever is still free. */
export const NEAR_ROLES: Record<PitchRole, readonly PitchRole[]> = {
  GK: ['GK'],
  RB: ['RB', 'RWB'],
  CB: ['CB'],
  LB: ['LB', 'LWB'],
  RWB: ['RWB', 'RB', 'RM'],
  LWB: ['LWB', 'LB', 'LM'],
  CDM: ['CDM', 'CM'],
  CM: ['CM', 'CDM', 'CAM'],
  CAM: ['CAM', 'CM'],
  RM: ['RM', 'RW', 'RB'],
  LM: ['LM', 'LW', 'LB'],
  RW: ['RW', 'RM'],
  LW: ['LW', 'LM'],
  ST: ['ST', 'CF'],
  CF: ['CF', 'ST'],
};

type Line = 'keeper' | 'back' | 'middle' | 'wing' | 'front';

export function lineOfRole(role: PitchRole): Line {
  if (role === 'GK') return 'keeper';
  if (role === 'CB' || role === 'RB' || role === 'LB' || role === 'RWB' || role === 'LWB') {
    return 'back';
  }
  if (role === 'RM' || role === 'LM' || role === 'RW' || role === 'LW') return 'wing';
  return role === 'ST' || role === 'CF' ? 'front' : 'middle';
}

/** Share of his ability a player loses between two lines of the pitch. */
const LINE_LOSS: Readonly<Record<string, number>> = {
  'middle-wing': 0.05,
  'front-wing': 0.07,
  'front-middle': 0.1,
  'back-middle': 0.1,
  'back-wing': 0.12,
  'back-front': 0.2,
};

/** 0 = his own place … 0.5 = a player who cannot do the job. */
export function positionLoss(slot: PitchRole, natural: PitchRole): number {
  if (slot === natural || NEAR_ROLES[slot].includes(natural)) return 0;
  const [a, b] = [lineOfRole(slot), lineOfRole(natural)];
  if (a === 'keeper') return 0.5;
  if (b === 'keeper') return 0.35;
  if (a === b) return a === 'wing' ? 0.03 : a === 'back' ? 0.05 : 0.02;
  return LINE_LOSS[[a, b].sort().join('-')] ?? 0.1;
}
