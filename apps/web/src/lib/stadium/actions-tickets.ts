'use server';

import { revalidatePath } from 'next/cache';

import { getManagerClub } from '@/lib/club/get-manager-club';
import { isTicketPrice } from '@/lib/stadium/ticket-price';
import { tryAdminClient } from '@/lib/supabase/admin';

export type TicketPriceState = { readonly error?: string; readonly ok?: boolean };

export async function saveTicketPrice(
  _prev: TicketPriceState,
  form: FormData,
): Promise<TicketPriceState> {
  const price = form.get('price');
  if (!isTicketPrice(price)) return { error: 'Wybierz ceny biletów.' };
  const club = await getManagerClub().catch(() => null);
  if (!club) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };
  const admin = tryAdminClient();
  const saved = await admin
    ?.from('clubs')
    .update({ ticket_price: price } as never)
    .eq('id', club.id);
  if (!saved || saved.error) return { error: 'Nie udało się zapisać cen. Spróbuj ponownie.' };
  revalidatePath('/stadium');
  return { ok: true };
}
