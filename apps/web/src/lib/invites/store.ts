import { inviteLimitReached, isInviteCode, newInviteCode } from '@/lib/invites/code';
import { openChallenge } from '@/lib/rivals/open-challenge';
import { tryAdminClient } from '@/lib/supabase/admin';

// Not a 'use server' module on purpose: it takes club ids.

export type Inviter = { readonly id: string; readonly name: string; readonly shortName: string };

/** The invitation code of a club, made on first use, and how many clubs came with it. */
export type InviteInfo = {
  readonly code: string;
  readonly used: number;
  /** Names of the clubs that came with the invitation, newest last. */
  readonly friends: readonly string[];
  /** Seats of the Liga ludzi that is still open for them. Null: no open league. */
  readonly freeSeats: number | null;
};

export async function loadInvite(clubId: string): Promise<InviteInfo | null> {
  const admin = tryAdminClient();
  if (!admin) return null;
  const read = () => admin.from('club_invites').select('code').eq('club_id', clubId).maybeSingle();
  let { data, error } = await read();
  if (error) return null;
  if (!data) {
    const code = newInviteCode();
    const made = await admin
      .from('club_invites')
      .insert({ club_id: clubId, code } as never)
      .select('code')
      .maybeSingle();
    // Another tab may have been first; the next visit shows its code.
    if (made.error) return null;
    ({ data, error } = made);
  }
  const code = (data as { code: string } | null)?.code;
  if (error || !isInviteCode(code)) return null;
  const uses = await admin
    .from('club_invite_uses')
    .select('invited_club_id', { count: 'exact', head: true })
    .eq('inviter_club_id', clubId);
  const names = await admin
    .from('club_invite_uses')
    .select('created_at, clubs!club_invite_uses_invited_club_id_fkey ( name )')
    .eq('inviter_club_id', clubId)
    .order('created_at', { ascending: true })
    .limit(INVITE_NAMES);
  const friends = (
    (names.data as unknown as { clubs: { name: string } | null }[] | null) ?? []
  ).flatMap((row) => (row.clubs ? [row.clubs.name] : []));
  return { code, used: uses.count ?? 0, friends, freeSeats: await freeSeatsOf(clubId) };
}

const INVITE_NAMES = 20;

/** Bot seats left in the open league of this club. Null when the league has started or none. */
async function freeSeatsOf(clubId: string): Promise<number | null> {
  const admin = tryAdminClient();
  if (!admin) return null;
  const mine = await admin
    .from('human_league_seats')
    .select('league_id, human_league!inner ( frozen )')
    .eq('kind', 'human')
    .eq('ref_id', clubId)
    .maybeSingle();
  const row = mine.data as unknown as {
    league_id: number;
    human_league: { frozen: boolean };
  } | null;
  if (mine.error || !row || row.human_league.frozen) return null;
  const free = await admin
    .from('human_league_seats')
    .select('slot', { count: 'exact', head: true })
    .eq('league_id', row.league_id)
    .eq('kind', 'bot');
  return free.error ? null : (free.count ?? 0);
}

export async function findInviter(code: unknown): Promise<Inviter | null> {
  const admin = tryAdminClient();
  if (!admin || !isInviteCode(code)) return null;
  const { data, error } = await admin
    .from('club_invites')
    .select('clubs ( id, name, short_name )')
    .eq('code', code)
    .maybeSingle();
  const club = (
    data as unknown as { clubs: { id: string; name: string; short_name: string } | null }
  )?.clubs;
  if (error || !club) return null;
  return { id: club.id, name: club.name, shortName: club.short_name };
}

/** After the club exists: remember who invited it and open a challenge. Never blocks onboarding. */
export async function acceptInvite(code: unknown, club: Inviter): Promise<void> {
  try {
    const admin = tryAdminClient();
    const inviter = await findInviter(code);
    if (!admin || !inviter || inviter.id === club.id) return;
    const uses = await admin
      .from('club_invite_uses')
      .select('invited_club_id', { count: 'exact', head: true })
      .eq('inviter_club_id', inviter.id);
    if (uses.error || inviteLimitReached(uses.count ?? 0)) return;
    const { error } = await admin
      .from('club_invite_uses')
      .insert({ invited_club_id: club.id, inviter_club_id: inviter.id } as never);
    if (error) return;
    // A free seat in the inviter's open league, so the friends play one table (D166).
    await admin.rpc(
      'invite_seat' as never,
      {
        p_inviter: inviter.id,
        p_club: club.id,
        p_name: club.name,
        p_short: club.shortName,
      } as never,
    );
    await openChallenge(admin, club, inviter);
  } catch {
    console.error('acceptInvite failed');
  }
}
