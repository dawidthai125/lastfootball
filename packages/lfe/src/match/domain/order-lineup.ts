import type { FormationCode } from '@lastfootball/domain';

import { formationByCode } from './formation';
import type { PitchRole } from './ids';
import { NEAR_ROLES, positionLoss } from './position-fit';

/**
 * Slot order for a formation. A winger stays wide when the shape changes.
 */
export function orderPlayersByRole<T extends { readonly role: PitchRole }>(
  players: readonly T[],
  formationCode: FormationCode,
): T[] {
  const unused = players.slice();
  const ordered: T[] = [];

  for (const slot of formationByCode(formationCode).slots) {
    const near = NEAR_ROLES[slot.role] ?? [slot.role];
    let pick = unused.findIndex((player) => player.role === slot.role);
    if (pick < 0) pick = unused.findIndex((player) => near.includes(player.role));
    if (pick < 0) pick = 0;
    const taken = unused.splice(pick, 1)[0];
    if (taken) ordered.push(taken);
  }

  return ordered;
}

/**
 * The same order, then swaps as long as two players do better in each other's place.
 * Used by matches with tactical depth, where a wrong place costs ability.
 */
export function assignPlayersToSlots<T extends { readonly role: PitchRole }>(
  players: readonly T[],
  formationCode: FormationCode,
): T[] {
  const ordered = orderPlayersByRole(players, formationCode);
  const slots = formationByCode(formationCode).slots;
  const loss = (at: number, who: number) => positionLoss(slots[at]!.role, ordered[who]!.role);
  for (let round = 0; round < ordered.length; round += 1) {
    let moved = false;
    for (let a = 0; a < ordered.length; a += 1) {
      for (let b = a + 1; b < ordered.length; b += 1) {
        if (loss(a, b) + loss(b, a) >= loss(a, a) + loss(b, b) - 1e-9) continue;
        [ordered[a], ordered[b]] = [ordered[b]!, ordered[a]!];
        moved = true;
      }
    }
    if (!moved) break;
  }
  return ordered;
}
