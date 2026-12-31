/** Server only. The caller has already checked that the owner asked for this. */

import { appleRefreshToken } from '@/lib/auth/social/accounts';
import { revokeApple } from '@/lib/auth/social/providers';
import { tryAdminClient } from '@/lib/supabase/admin';

export const DELETE_FAILED = 'Nie udało się usunąć konta. Spróbuj ponownie.';

/** The sentence for the player, or null when the club and the account are gone. */
export async function removeAccount(userId: string): Promise<string | null> {
  const admin = tryAdminClient();
  if (!admin) return DELETE_FAILED;
  const club = await admin.rpc('delete_manager_club' as never, { p_user_id: userId } as never);
  if (club.error) {
    console.error('deleteAccount: club failed', { code: club.error.code });
    return DELETE_FAILED;
  }
  // Read now: it goes with the account.
  const appleToken = await appleRefreshToken(userId).catch(() => null);
  // The rest of the account rows go with the user. A failure here can be repeated.
  const gone = await admin.auth.admin.deleteUser(userId);
  if (gone.error) {
    console.error('deleteAccount: user failed', { status: gone.error.status });
    return 'Klub jest usunięty, ale konto jeszcze nie. Spróbuj ponownie za chwilę.';
  }
  if (appleToken) await revokeApple(appleToken);
  return null;
}
