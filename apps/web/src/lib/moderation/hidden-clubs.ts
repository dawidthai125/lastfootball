import type { FixtureDto } from '@/lib/fixtures/types';
import { isBotClubId } from '@/lib/league/human-league';
import { tryAdminClient } from '@/lib/supabase/admin';

/** Clubs of other players whose names one account does not want to see in the phone app. */

export const HIDDEN_CLUB = { name: 'Ukryty klub', shortName: 'UKR' } as const;

const CLUB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type HiddenClub = { readonly id: string; readonly name: string };

/** The opponent's club id when a player runs it. Null for clubs of the computer. */
export function playerRivalId(dto: FixtureDto): string | null {
  if (dto.competition !== 'challenge' && dto.competition !== 'human') return null;
  const id = dto.opponentClubId;
  return CLUB_ID.test(id) && !isBotClubId(id) ? id : null;
}

/** The same match without the name of a hidden club. The note may contain the name too. */
export function withoutHiddenName(dto: FixtureDto, hidden: ReadonlySet<string>): FixtureDto {
  const id = playerRivalId(dto);
  if (!id || !hidden.has(id)) return dto;
  return { ...dto, opponent: { id, ...HIDDEN_CLUB }, matchNote: null };
}

/** Null when the list could not be read. */
export async function listHiddenClubs(userId: string): Promise<readonly HiddenClub[] | null> {
  const admin = tryAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from('hidden_clubs' as never)
    .select('club_id, club_name')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error || !data) return null;
  return (data as unknown as { club_id: string; club_name: string }[]).map((row) => ({
    id: row.club_id,
    name: row.club_name,
  }));
}

/** For matches: a list that cannot be read must not close the calendar. */
export async function hiddenClubIds(userId: string): Promise<ReadonlySet<string>> {
  const clubs = await listHiddenClubs(userId).catch(() => null);
  return new Set((clubs ?? []).map((club) => club.id));
}

/** Safe to repeat. */
export async function hideClub(userId: string, club: HiddenClub): Promise<boolean> {
  const admin = tryAdminClient();
  if (!admin) return false;
  const { error } = await admin
    .from('hidden_clubs' as never)
    .insert({ user_id: userId, club_id: club.id, club_name: club.name } as never);
  return !error || error.code === '23505';
}

export async function showClub(userId: string, clubId: string): Promise<boolean> {
  if (!CLUB_ID.test(clubId)) return true;
  const admin = tryAdminClient();
  if (!admin) return false;
  const { error } = await admin
    .from('hidden_clubs' as never)
    .delete()
    .eq('user_id', userId)
    .eq('club_id', clubId);
  return !error;
}
