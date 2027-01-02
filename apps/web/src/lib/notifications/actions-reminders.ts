'use server';

import { revalidatePath } from 'next/cache';

import { saveNotificationPrefs } from '@/lib/notifications/actions';

export type ReminderActionState = { readonly error?: string | null; readonly message?: string };

/**
 * One switch for all e-mail reminders. On turns on every kind, off stops the e-mails and keeps the
 * kinds. Single kinds stay in the settings of the site.
 */
export async function setReminders(
  _prev: ReminderActionState,
  form: FormData,
): Promise<ReminderActionState> {
  const mode = form.get('mode');
  if (mode !== 'on' && mode !== 'off') return { error: 'Nieznany wybór.' };
  const saved = await saveNotificationPrefs(
    mode === 'on'
      ? {
          email: true,
          kinds: { matchday: true, human_round: true, offer: true, challenge: true },
        }
      : { email: false },
  );
  if (!saved.ok) return { error: saved.message };
  revalidatePath('/hub');
  return {
    error: null,
    message: mode === 'on' ? 'Przypomnienia są włączone.' : 'Przypomnienia są wyłączone.',
  };
}
