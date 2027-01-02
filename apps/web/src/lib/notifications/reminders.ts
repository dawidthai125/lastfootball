/** Server only. E-mail reminders as one switch (D183), for the first screen of the site and phone. */

import { emailChannelState, readPrefs } from '@/lib/notifications/settings';
import { NOTIFICATION_KINDS } from '@/lib/notifications/types';
import { tryAdminClient } from '@/lib/supabase/admin';

/** `ask`: never chosen. */
export type ReminderState = 'ask' | 'on' | 'off';

export const REMINDERS_TEXT =
  'Krótki e-mail, gdy czeka mecz, kolejka Ligi ludzi, oferta za zawodnika albo wynik wyzwania. Najwyżej dwa dziennie, bez reklam. Wypiszesz się jednym kliknięciem.';

/** Null when it cannot be switched on: no confirmed address, or the facts are unknown. */
export async function loadReminderState(userId: string): Promise<ReminderState | null> {
  const admin = tryAdminClient();
  if (!admin) return null;
  try {
    const [prefs, email, choice] = await Promise.all([
      readPrefs(admin, userId),
      emailChannelState(admin, userId),
      admin.from('notification_prefs').select('chosen_at').eq('user_id', userId).maybeSingle(),
    ]);
    if (!prefs || choice.error || email !== 'ready') return null;
    if (prefs.email && NOTIFICATION_KINDS.some((kind) => prefs.kinds[kind])) return 'on';
    return choice.data?.chosen_at ? 'off' : 'ask';
  } catch {
    return null;
  }
}
