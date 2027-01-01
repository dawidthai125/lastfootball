'use server';

import { revalidatePath } from 'next/cache';

import { env } from '@/config/env';
import { gameDateString } from '@/lib/fixtures/played-unlock';
import { isPersonality, nextMorale } from '@/lib/squad/depth';
import { isTalkTone, talkMessage, talkToPlayer, TALK_TAKEN } from '@/lib/squad/player-talk';
import { tryAdminClient } from '@/lib/supabase/admin';
import { retryDeadlock } from '@/lib/supabase/retry-deadlock';
import { createClient } from '@/lib/supabase/server';

export type PlayerTalkState = { readonly error?: string; readonly message?: string };

export async function talkWithPlayer(
  _prev: PlayerTalkState,
  formData: FormData,
): Promise<PlayerTalkState> {
  if (!env.isSupabaseConfigured) return { error: 'Supabase nie jest skonfigurowany.' };
  const playerId = String(formData.get('playerId') ?? '');
  const tone = formData.get('tone');
  if (!playerId || !isTalkTone(tone)) return { error: 'Wybierz, co powiedzieć.' };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Sesja wygasła.' };
  const { data: club } = await supabase
    .from('clubs')
    .select('id')
    .eq('owner_id', user.id)
    .maybeSingle();
  const clubId = (club as { id: string } | null)?.id;
  if (!clubId) return { error: 'Nie znaleziono klubu.' };
  const { data } = await supabase
    .from('players')
    .select('form, morale, personality, on_loan')
    .eq('id', playerId)
    .eq('club_id', clubId)
    .eq('academy_track', false)
    .is('departed_at', null)
    .maybeSingle();
  const player = data as {
    form: number | null;
    morale: number | null;
    personality: string | null;
    on_loan: boolean | null;
  } | null;
  if (!player) return { error: 'Nie znaleziono zawodnika.' };
  if (player.on_loan === true) return { error: 'Ten zawodnik jest na wypożyczeniu.' };
  const morale = player.morale ?? 60;
  const talk = talkToPlayer(tone, {
    form: player.form ?? 60,
    morale,
    personality: isPersonality(player.personality) ? player.personality : 'spokojny',
  });
  const admin = tryAdminClient();
  if (!admin) return { error: 'Rozmowy nie są skonfigurowane na serwerze.' };
  const { data: saved, error } = await retryDeadlock(() =>
    admin.rpc(
      'talk_player' as never,
      {
        p_club_id: clubId,
        p_player_id: playerId,
        p_today: gameDateString(),
        p_delta: talk.delta,
      } as never,
    ),
  );
  if (error) return { error: 'Nie udało się zapisać rozmowy. Spróbuj ponownie.' };
  if ((saved as unknown) === 'today') return { error: TALK_TAKEN };
  if ((saved as unknown) !== 'ok') return { error: 'Nie znaleziono zawodnika.' };
  revalidatePath('/squad');
  revalidatePath(`/players/${playerId}`);
  return { message: talkMessage(talk.answer, nextMorale(morale, talk.delta) - morale) };
}
