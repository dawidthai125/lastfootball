'use server';

import { revalidatePath } from 'next/cache';

import { getManagerClub } from '@/lib/club/get-manager-club';
import { ownerPerks } from '@/lib/shop/perks';
import {
  cleanTacticName,
  FREE_TACTIC_SLOTS,
  isFormationCode,
  PLUS_TACTIC_SLOTS,
  readTactic,
  type SavedTactic,
} from '@/lib/tactics/club-tactic';
import { loadClubTactics, storeClubTactics } from '@/lib/tactics/store';

export type TacticState = { readonly error?: string; readonly message?: string };

const READ_ERROR = 'Nie udało się odczytać taktyki. Spróbuj ponownie.';
const SAVE_ERROR = 'Nie udało się zapisać taktyki. Spróbuj ponownie.';

/** `intent`: save = play like this · store = also keep under a name · delete = forget a name. */
export async function saveTactic(_prev: TacticState, form: FormData): Promise<TacticState> {
  const club = await getManagerClub().catch(() => null);
  if (!club) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };
  const intent = String(form.get('intent') ?? 'save');
  const text = String(form.get('tactic') ?? '');
  let raw: unknown = null;
  try {
    raw = text.length <= 8_000 ? JSON.parse(text || 'null') : null;
  } catch {
    raw = null;
  }
  // Unknown shapes would quietly turn into the default tactic and wipe the saved one.
  if (!isFormationCode((raw as { formation?: unknown } | null)?.formation)) raw = null;

  if (intent === 'save') {
    if (!raw) return { error: 'Nie udało się odczytać ustawień.' };
    if (!(await storeClubTactics(club.id, { current: readTactic(raw) }))) {
      return { error: SAVE_ERROR };
    }
    revalidatePath('/tactics');
    return { message: 'Zapisane. Tak zagrasz w następnym meczu.' };
  }

  const name = cleanTacticName(form.get('name'));
  if (!name) return { error: 'Podaj nazwę taktyki.' };
  const stored = await loadClubTactics(club.id);
  if (!stored) return { error: READ_ERROR };
  const others = stored.saved.filter((item) => item.name !== name);

  if (intent === 'delete') {
    if (!(await storeClubTactics(club.id, { saved: others }))) return { error: SAVE_ERROR };
    revalidatePath('/tactics');
    return { message: `Usunięto taktykę „${name}”.` };
  }

  if (!raw) return { error: 'Nie udało się odczytać ustawień.' };
  const perks = await ownerPerks(club.ownerId);
  const limit = perks.managerPlus ? PLUS_TACTIC_SLOTS : FREE_TACTIC_SLOTS;
  if (others.length >= limit) {
    return {
      error: `Limit zapisanych taktyk: ${limit}. Usuń jedną albo nadpisz ją tą samą nazwą.`,
    };
  }
  const saved: SavedTactic[] = [...others, { name, tactic: readTactic(raw) }];
  if (!(await storeClubTactics(club.id, { saved }))) return { error: SAVE_ERROR };
  revalidatePath('/tactics');
  return { message: `Zapisano taktykę „${name}”.` };
}
