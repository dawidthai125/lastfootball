'use server';

import { getManagerClub } from '@/lib/club/get-manager-club';
import { FIRST_MATCH_ID } from '@/lib/first-match/constants';
import { gameDateString } from '@/lib/fixtures/played-unlock';
import { saveStartingXi } from '@/lib/squad/actions';
import { listClubPlayers } from '@/lib/squad/get-players';
import { lineupProblem, repairLineup } from '@/lib/squad/lineup-problem';
import { resolveClubSquad } from '@/lib/squad/resolve-club-squad';
import { pickBestXi } from '@/lib/squad/validate-starting-xi';
import type { SaveXiActionState } from '@/lib/squad/xi-action-state';
import { loadTacticOrDefault } from '@/lib/tactics/store';

/**
 * The two buttons of the line-up editor in one tap, for the phone. `repair` changes only who
 * cannot play, `best` picks the strongest eleven for the saved shape. Saved like a choice by hand.
 */
export async function autoLineup(
  _prev: SaveXiActionState,
  formData: FormData,
): Promise<SaveXiActionState> {
  const club = await getManagerClub();
  if (!club) return { error: 'Nie znaleziono klubu.' };
  const rows = await listClubPlayers(club.id).catch(() => null);
  if (!rows) return { error: 'Nie udało się odczytać kadry. Spróbuj ponownie.' };
  const today = gameDateString();
  let players: readonly { readonly id: string; readonly starter: boolean }[];
  if (formData.get('mode') === 'best') {
    const { formation } = await loadTacticOrDefault(club.id);
    players = pickBestXi(resolveClubSquad(club, rows).players, today, formation);
  } else {
    players = repairLineup(club.id, rows, today);
  }
  const starters = new Set(players.filter((p) => p.starter).map((p) => p.id));
  const problem = lineupProblem(
    club.id,
    rows.map((row) => ({ ...row, starter: starters.has(row.id) })),
    today,
  );
  if (problem) return { error: problem };
  const form = new FormData();
  form.set('matchId', FIRST_MATCH_ID);
  form.set('starterIds', [...starters].join(','));
  return saveStartingXi({}, form);
}
