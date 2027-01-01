'use server';

import { revalidatePath } from 'next/cache';

import { getManagerClub } from '@/lib/club/get-manager-club';
import { resolveLook } from '@/lib/club/look';
import { ownerPerks } from '@/lib/shop/perks';
import { tryAdminClient } from '@/lib/supabase/admin';

export type LookState = { readonly error?: string; readonly ok?: boolean };

/** New colours, crest and shirt of the own club. Free looks for all, packs for their owners. */
export async function saveClubLook(_prev: LookState, form: FormData): Promise<LookState> {
  const club = await getManagerClub().catch(() => null);
  if (!club) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };
  const field = (name: string) => String(form.get(name) ?? '');
  const result = resolveLook(
    { colors: field('colors'), crest: field('crest'), kit: field('kit') },
    club,
    await ownerPerks(club.ownerId),
  );
  if ('error' in result) return result;
  const admin = tryAdminClient();
  if (!admin) return { error: 'Zapis nie jest skonfigurowany na serwerze.' };
  const { error } = await admin
    .from('clubs')
    .update({
      primary_color: result.look.primaryColor,
      secondary_color: result.look.secondaryColor,
      crest_template_id: result.look.crestTemplateId,
      kit_pattern: result.look.kitPattern,
    } as never)
    .eq('id', club.id)
    .eq('owner_id', club.ownerId);
  if (error) {
    console.error('saveClubLook failed', { code: error.code });
    return { error: 'Nie udało się zapisać wyglądu. Spróbuj ponownie.' };
  }
  revalidatePath('/', 'layout');
  return { ok: true };
}
