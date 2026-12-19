export type CompleteFirstMatchState = {
  error: string | null;
  /** The club plays at home. Missing when this call did not play the match. */
  score?: { home: number; away: number };
};

export const COMPLETE_FIRST_MATCH_INITIAL: CompleteFirstMatchState = { error: null };
