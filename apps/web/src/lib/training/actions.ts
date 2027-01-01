'use server';

import { serverDb } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

import { env } from '@/config/env';
import { createClient } from '@/lib/supabase/server';
import { countClubPlayedFixtures } from '@/lib/fixtures/count-played';
import { unlockPlayedCount } from '@/lib/fixtures/played-unlock';
import { listClubPlayers } from '@/lib/squad/get-players';
import { readClubBuild } from '@/lib/club/read-build';
import { staffSpec } from '@/lib/training/staff';
import { trainingSessionCap } from '@/lib/stadium/levels';
import { completeTrainingSession } from '@/lib/training/complete-session';
import { gainStyle, gainTempo, gainWidth } from '@/lib/training/style';
import type { TrainingActionState } from '@/lib/training/action-types';
import type { TrainingFocusId, TrainingIntensityId } from '@/lib/training/types';

const FOCUS_IDS = new Set<TrainingFocusId>(['tactics', 'technique', 'physical', 'regeneration']);
const INTENSITY_IDS = new Set<TrainingIntensityId>(['light', 'normal', 'high']);

function asFocus(raw: string): TrainingFocusId | null {
  return FOCUS_IDS.has(raw as TrainingFocusId) ? (raw as TrainingFocusId) : null;
}

function asIntensity(raw: string): TrainingIntensityId | null {
  return INTENSITY_IDS.has(raw as TrainingIntensityId) ? (raw as TrainingIntensityId) : null;
}

export async function runTrainingSession(
  _prev: TrainingActionState,
  formData: FormData,
): Promise<TrainingActionState> {
  if (!env.isSupabaseConfigured) {
    return { error: 'Supabase nie jest skonfigurowany.' };
  }

  const focusId = asFocus(String(formData.get('focusId') ?? ''));
  const intensityId = asIntensity(String(formData.get('intensityId') ?? ''));
  if (!focusId || !intensityId) {
    return { error: 'Nieprawidłowy fokus lub intensywność.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Sesja wygasła.' };

  const { data: club, error: clubErr } = await supabase
    .from('clubs')
    .select('id, last_training_on, season_number')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (clubErr || !club) return { error: 'Nie znaleziono klubu.' };

  const clubRow = club as {
    id: string;
    last_training_on: string | null;
    season_number: number | null;
  };
  const playedThisSeason = await countClubPlayedFixtures(supabase, clubRow.id);
  if (playedThisSeason == null)
    return { error: 'Nie udało się odczytać meczów. Spróbuj ponownie.' };
  const playedCount = unlockPlayedCount(playedThisSeason, clubRow.season_number ?? 1);
  const activePlayers = await listClubPlayers(clubRow.id).catch(() => null);
  if (!activePlayers) return { error: 'Nie udało się odczytać kadry. Spróbuj ponownie.' };
  const build = await readClubBuild(supabase, clubRow.id);
  if (build.readFailed) return { error: 'Nie udało się odczytać klubu. Spróbuj ponownie.' };

  const train = (squad: Awaited<ReturnType<typeof listClubPlayers>>) =>
    completeTrainingSession(supabase, {
      clubId: clubRow.id,
      lastTrainingOn: clubRow.last_training_on,
      playedCount,
      activePlayers: squad,
      focusId,
      intensityId,
      coachGroup: build.coachGroup,
      assistantGroup: build.assistantGroup,
      sessionCap:
        trainingSessionCap(build.levels.trainingCenter) + staffSpec(build.staffLevel).extraGrowth,
    });
  let result = await train(activePlayers);
  // A match or a transfer landed in between: once more on the squad as it is now.
  if (!result.ok && result.moved) {
    const again = await listClubPlayers(clubRow.id).catch(() => null);
    if (again) result = await train(again);
  }

  if (!result.ok) return { error: result.error };

  const nextStyle = gainStyle(build.stylePressing, focusId, intensityId);
  const nextTempo = gainTempo(build.styleTempo, focusId, intensityId);
  const nextWidth = gainWidth(build.styleWidth, focusId, intensityId);
  if (!result.skipped && nextStyle !== build.stylePressing) {
    await serverDb(supabase)
      .from('clubs')
      .update({ style_pressing: nextStyle } as never)
      .eq('id', clubRow.id);
  }
  if (!result.skipped && nextTempo !== build.styleTempo) {
    await serverDb(supabase)
      .from('clubs')
      .update({ style_tempo: nextTempo } as never)
      .eq('id', clubRow.id);
  }
  if (!result.skipped && nextWidth !== build.styleWidth) {
    await serverDb(supabase)
      .from('clubs')
      .update({ style_width: nextWidth } as never)
      .eq('id', clubRow.id);
  }

  revalidatePath('/training');
  revalidatePath('/squad');
  revalidatePath('/hub');
  for (const player of result.summary.skillUpNames) {
    revalidatePath(`/players/${player.id}`);
  }

  return {
    ok: true,
    skipped: result.skipped,
    summary: result.summary,
  };
}
