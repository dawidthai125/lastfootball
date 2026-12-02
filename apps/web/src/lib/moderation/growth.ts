import { tryAdminClient } from '@/lib/supabase/admin';

const DAY = 86_400_000;

export type Growth = {
  readonly clubs: number;
  readonly firstMatchDone: number;
  readonly new7d: number;
  readonly new30d: number;
  readonly active3d: number;
  readonly active7d: number;
  /** Clubs at least 7 days old, and how many of them played 7+ days after founding. */
  readonly d7Eligible: number;
  readonly d7Returned: number;
};

type ClubRow = { id: string; created_at: string; first_match_completed_at: string | null };
type PlayedRow = { club_id: string; played_at: string };

/** Pure: counts from raw rows. Test and operator accounts are included, there is no flag for them. */
export function growthFrom(
  clubs: readonly ClubRow[],
  played: readonly PlayedRow[],
  now: number,
): Growth {
  const lastAt = new Map<string, number>();
  for (const row of played) {
    const at = Date.parse(row.played_at);
    if (Number.isNaN(at)) continue;
    lastAt.set(row.club_id, Math.max(lastAt.get(row.club_id) ?? 0, at));
  }
  let d7Eligible = 0;
  let d7Returned = 0;
  for (const club of clubs) {
    const born = Date.parse(club.created_at);
    if (now - born < 7 * DAY) continue;
    d7Eligible++;
    if ((lastAt.get(club.id) ?? 0) - born >= 7 * DAY) d7Returned++;
  }
  const since = (days: number) => clubs.filter((c) => now - Date.parse(c.created_at) < days * DAY);
  const activeIn = (days: number) =>
    clubs.filter((c) => now - (lastAt.get(c.id) ?? 0) < days * DAY).length;
  return {
    clubs: clubs.length,
    firstMatchDone: clubs.filter((c) => c.first_match_completed_at !== null).length,
    new7d: since(7).length,
    new30d: since(30).length,
    active3d: activeIn(3),
    active7d: activeIn(7),
    d7Eligible,
    d7Returned,
  };
}

export async function loadGrowth(now = Date.now()): Promise<Growth | null> {
  const admin = tryAdminClient();
  if (!admin) return null;
  const [clubs, played] = await Promise.all([
    admin.from('clubs').select('id, created_at, first_match_completed_at').limit(5000),
    admin
      .from('fixtures')
      .select('club_id, played_at')
      .eq('status', 'played')
      .not('played_at', 'is', null)
      .limit(20000),
  ]);
  if (clubs.error || played.error) return null;
  return growthFrom(clubs.data as ClubRow[], played.data as PlayedRow[], now);
}
