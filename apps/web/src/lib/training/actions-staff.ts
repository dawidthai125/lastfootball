'use server';

import { revalidatePath } from 'next/cache';

import { getManagerClub } from '@/lib/club/get-manager-club';
import { CASH_STALE_ERROR, writeClubCash } from '@/lib/finance/club-cash';
import { recordMovement } from '@/lib/finance/record-movement';
import type { TrainingActionState } from '@/lib/training/action-types';
import { moveStaff, parseStaffLevel, staffSpec } from '@/lib/training/staff';

export async function changeStaffLevel(
  _prev: TrainingActionState,
  form: FormData,
): Promise<TrainingActionState> {
  const club = await getManagerClub().catch(() => null);
  if (!club) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };
  const current = parseStaffLevel(club.staffLevel);
  const move = moveStaff({ current, next: form.get('level'), cash: club.cashBalance });
  if (!move.ok) {
    return {
      error:
        move.reason === 'cash'
          ? 'Za mało środków na lepszy sztab.'
          : 'Poziom sztabu zmienia się o jeden. Odśwież i spróbuj ponownie.',
    };
  }
  if (move.level === current) return { ok: true };
  const written = await writeClubCash({
    clubId: club.id,
    expected: club.cashBalance,
    next: club.cashBalance - move.fee,
    extra: { staff_level: move.level },
  });
  if (written === 'stale') return { error: CASH_STALE_ERROR };
  if (written === 'error') return { error: 'Nie udało się zmienić sztabu. Spróbuj ponownie.' };
  if (move.fee > 0) {
    await recordMovement({
      club_id: club.id,
      category: 'coach_hire',
      label: `Sztab: ${staffSpec(move.level).label}`,
      amount: -move.fee,
    });
  }
  revalidatePath('/training');
  revalidatePath('/finance');
  return { ok: true };
}
