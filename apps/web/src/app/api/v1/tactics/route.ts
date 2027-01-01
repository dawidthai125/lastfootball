import {
  FORMATION_CODES,
  formationByCode,
  PLAYER_DUTIES,
  positionLoss,
  type PitchRole,
  type PlayerDutyId,
} from '@lastfootball/lfe';

import { fail, ok } from '@/lib/api/http';
import { clubRoute, READ } from '@/lib/api/route';
import { orderForFormation } from '@/lib/match/order-xi';
import { roleLabel } from '@/lib/match/role-label';
import { ownerPerks } from '@/lib/shop/perks';
import { resolveClubSquad, SquadUnavailableError } from '@/lib/squad';
import { listClubPlayers } from '@/lib/squad/get-players';
import {
  FREE_TACTIC_SLOTS,
  MENTALITIES,
  PLUS_TACTIC_SLOTS,
  TACTIC_NAME_MAX,
} from '@/lib/tactics/club-tactic';
import { DUTY_LABEL, MENTALITY_LABEL } from '@/lib/tactics/labels';
import { loadClubTactics } from '@/lib/tactics/store';

export const dynamic = 'force-dynamic';

/** A bigger loss than this means the player is out of his position. */
const OUT_OF_POSITION = 0.05;

/** Everything is worked out here, so the phone draws the same eleven the match will use. */
export const GET = clubRoute(
  READ,
  async ({ club }) => {
    const [stored, perks, rows] = await Promise.all([
      loadClubTactics(club.id),
      ownerPerks(club.ownerId),
      listClubPlayers(club.id),
    ]);
    if (!stored) return fail('unavailable', 'Nie udało się odczytać taktyki. Spróbuj ponownie.');
    let squad;
    try {
      squad = resolveClubSquad(club, rows);
    } catch (error) {
      if (error instanceof SquadUnavailableError) return fail('conflict', error.message);
      throw error;
    }
    const starters = squad.players
      .filter((p) => p.starter && p.status !== 'DEPARTED')
      .map((p) => ({
        id: p.id,
        name: p.name,
        number: p.shirtNumber,
        position: p.position,
        role: (p.pitchRole ?? 'CM') as PitchRole,
      }));
    return ok({
      current: stored.current,
      saved: stored.saved,
      slots: perks.managerPlus ? PLUS_TACTIC_SLOTS : FREE_TACTIC_SLOTS,
      nameMax: TACTIC_NAME_MAX,
      mentalities: MENTALITIES.map((value) => ({ value, label: MENTALITY_LABEL[value] })),
      duties: (
        Object.entries(PLAYER_DUTIES) as [PlayerDutyId, { roles: readonly PitchRole[] }][]
      ).map(([id, duty]) => ({ id, ...DUTY_LABEL[id], roles: duty.roles })),
      starters,
      formations: FORMATION_CODES.map((code) => {
        const order = orderForFormation(starters, code);
        return {
          code,
          slots: formationByCode(code).slots.flatMap((slot, index) => {
            const player = order[index];
            if (!player) return [];
            return [
              {
                playerId: player.id,
                role: slot.role,
                label: roleLabel(slot.role),
                // The own goal is at the bottom of the screen.
                left: Math.round(slot.anchor.y * 100),
                top: Math.round((1 - slot.anchor.x) * 100),
                outOfPosition: positionLoss(slot.role, player.role) > OUT_OF_POSITION,
              },
            ];
          }),
        };
      }),
    });
  },
  { beforeFirstMatch: true },
);
