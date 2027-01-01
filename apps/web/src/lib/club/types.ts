import type { LeagueTier } from '@/lib/league/league-tier';

export type ClubDto = {
  id: string;
  ownerId: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  crestTemplateId: string;
  /** Shirt of the kit pack; 'plain' for everyone else (D171). */
  kitPattern?: string;
  createdAt: string;
  /** SSOT — set once after first match Post Match confirm. */
  firstMatchCompletedAt: string | null;
  /** Club cash SSOT (LFE-ECONOMY-01). */
  cashBalance: number;
  /** Transfer window SSOT (LFE-TRANSFERS-01). */
  transferWindowOpen: boolean;
  /**
   * UTC calendar date (`YYYY-MM-DD`) of last team training session,
   * or null if never trained (LFE-TRAINING-01).
   */
  lastTrainingOn: string | null;
  /** Current season index, 1-based (LFE-SEASON-END-01). */
  seasonNumber: number;
  /**
   * Season lifecycle phase SSOT (LFE-SEASON-END-01 · AC-10).
   * `offseason` persists until Confirm N+1 (D85).
   */
  seasonPhase: 'in_season' | 'offseason';
  /** League rung SSOT (LFE-PROMOTION-01 · D88). */
  leagueTier: LeagueTier;
  /** 1 to 3, see `lib/training/staff`. Missing in older match snapshots. */
  staffLevel?: number;
  /** Season number already paid for the top-half goal. Null until the first payout. */
  seasonGoalPaidFor?: number | null;
  /** Sentence written when the manager confirms the next season. */
  seasonGoalNote?: string | null;
};

export function isFirstMatchCompleted(club: ClubDto | null | undefined): boolean {
  return Boolean(club?.firstMatchCompletedAt);
}

export type ClubWizardDraft = {
  step: 1 | 2 | 3 | 4;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  crestTemplateId: string;
};

export const CLUB_WIZARD_DRAFT_KEY = 'lf.club.wizard.draft.v1';

/**
 * Onboarding presentation package (stadium / squad / coach).
 * League label runtime SSOT = `resolveLeagueTierLabel` (D88) — not this object.
 */
export const STARTER_PACKAGE = {
  stadiumLabel: (clubName: string) => `Arena ${clubName}`,
  stadiumCapacity: '4 200 miejsc',
  squad: 'XI + ławka (skład startowy)',
  coach: 'Bez trenera. Zatrudnisz go w Treningu.',
} as const;
