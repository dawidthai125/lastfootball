import type { SideStyle } from '@/lib/fixtures/create-session';
import { readTactic, type ClubTactic } from '@/lib/tactics/club-tactic';
import { clampStyle } from '@/lib/training/style';

/** Home side of a human league match, frozen with the line-ups (D137). */
export type HumanHomeSetup = {
  readonly homePitchLevel: number;
  readonly homeStylePressing: number;
  readonly homeStyleTempo: number;
  readonly homeStyleWidth: number;
  readonly homePressLine: 'high' | 'mid' | 'low';
  readonly homePressShape: 'left_high' | 'right_high' | 'split' | 'flat';
};

/** A bot, or an unreadable value, plays with the neutral setup. */
export function parseHomeSetup(value: unknown): HumanHomeSetup {
  const row = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const number = (key: string) => {
    const raw = row[key];
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
  };
  const line = row.homePressLine;
  const shape = row.homePressShape;
  return {
    homePitchLevel: Math.max(0, Math.min(3, Math.trunc(number('homePitchLevel')))),
    homeStylePressing: clampStyle(number('homeStylePressing')),
    homeStyleTempo: clampStyle(number('homeStyleTempo')),
    homeStyleWidth: clampStyle(number('homeStyleWidth')),
    homePressLine: line === 'high' || line === 'low' ? line : 'mid',
    homePressShape:
      shape === 'left_high' || shape === 'right_high' || shape === 'split' ? shape : 'flat',
  };
}

/** Tactics of both clubs, closed with the line-ups (D170). Null = closed before they counted. */
export type HumanTactics = {
  readonly home: ClubTactic;
  readonly away: ClubTactic;
  readonly awayStyle: SideStyle;
};

export function styleOfSetup(setup: HumanHomeSetup): SideStyle {
  return {
    pressing: setup.homeStylePressing,
    tempo: setup.homeStyleTempo,
    width: setup.homeStyleWidth,
    line: setup.homePressLine,
    shape: setup.homePressShape,
  };
}

export function parseHumanTactics(value: unknown): HumanTactics | null {
  const row = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  if (!row.homeTactic || !row.awayTactic) return null;
  return {
    home: readTactic(row.homeTactic),
    away: readTactic(row.awayTactic),
    awayStyle: styleOfSetup(parseHomeSetup(row.awaySetup)),
  };
}
