'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { env } from '@/config/env';
import { isOwnPassword } from '@/lib/account/check-password';
import { DELETE_FAILED, removeAccount } from '@/lib/account/remove-account';
import { spendHandoff } from '@/lib/auth/social/accounts';
import { DELETE_COOKIE } from '@/lib/auth/social/finish';
import { createClient } from '@/lib/supabase/server';

export type DeleteAccountState = { readonly error: string | null };

/**
 * Deletes the signed-in account for good. Asks for the typed word and
 * for the password or a fresh sign-in with Apple or Google.
 */
export async function deleteAccount(
  _prev: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  if (!env.supabaseUrl || !env.supabaseAnonKey) return { error: DELETE_FAILED };
  if (
    String(formData.get('confirm') ?? '')
      .trim()
      .toUpperCase() !== 'USUŃ'
  ) {
    return { error: 'Wpisz słowo USUŃ, żeby potwierdzić.' };
  }
  const password = String(formData.get('password') ?? '');

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };

  if (password) {
    if (!(await isOwnPassword(user, password))) return { error: 'Nieprawidłowe hasło.' };
  } else {
    // Confirmed with Apple or Google a moment ago, on this device and for this account.
    const jar = await cookies();
    const code = jar.get(DELETE_COOKIE)?.value;
    if (!code) return { error: 'Podaj hasło.' };
    jar.delete(DELETE_COOKIE);
    if ((await spendHandoff(code, 'delete', null)) !== user.id) {
      return { error: 'Potwierdzenie wygasło. Potwierdź ponownie albo podaj hasło.' };
    }
  }

  const failed = await removeAccount(user.id);
  if (failed) return { error: failed };

  await supabase.auth.signOut({ scope: 'local' });
  revalidatePath('/', 'layout');
  redirect('/konto-usuniete');
}
