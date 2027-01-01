import {
  DEFAULT_TACTIC,
  readSavedTactics,
  readTactic,
  type ClubTactic,
  type SavedTactic,
} from '@/lib/tactics/club-tactic';
import { tryAdminClient } from '@/lib/supabase/admin';

// Not a 'use server' module on purpose: it takes a club id. Callers authorise the owner first.
// A rival's tactic may be used in a match, but is never shown.

export type ClubTactics = { readonly current: ClubTactic; readonly saved: readonly SavedTactic[] };

/** Null = the read failed. A club that never set anything plays the default. */
export async function loadClubTactics(clubId: string): Promise<ClubTactics | null> {
  const admin = tryAdminClient();
  if (!admin) return { current: DEFAULT_TACTIC, saved: [] };
  const { data, error } = await admin
    .from('club_tactics' as never)
    .select('current, saved')
    .eq('club_id', clubId)
    .maybeSingle();
  if (error) {
    console.error('loadClubTactics failed', { code: error.code });
    return null;
  }
  const row = data as unknown as { current: unknown; saved: unknown } | null;
  return { current: readTactic(row?.current), saved: readSavedTactics(row?.saved) };
}

/** A match must start also when the tactic cannot be read. */
export async function loadTacticOrDefault(clubId: string): Promise<ClubTactic> {
  return (await loadClubTactics(clubId))?.current ?? DEFAULT_TACTIC;
}

export async function storeClubTactics(
  clubId: string,
  change: { readonly current?: ClubTactic; readonly saved?: readonly SavedTactic[] },
): Promise<boolean> {
  const admin = tryAdminClient();
  if (!admin) return false;
  const { error } = await admin
    .from('club_tactics' as never)
    .upsert({ club_id: clubId, ...change, updated_at: new Date().toISOString() } as never, {
      onConflict: 'club_id',
    });
  if (error) console.error('storeClubTactics failed', { code: error.code });
  return !error;
}
