import { fail, ok } from '@/lib/api/http';
import { findOwnMatch } from '@/lib/api/match';
import { clubRoute, WRITE } from '@/lib/api/route';
import { hideClub, playerRivalId } from '@/lib/moderation/hidden-clubs';

export const dynamic = 'force-dynamic';

/** Hides the opponent of an own match for this account, on every phone. */
export const POST = clubRoute(WRITE, async ({ club, user, params }) => {
  const dto = await findOwnMatch(club, params.id);
  const id = dto && playerRivalId(dto);
  if (!id) return fail('not_found', 'Nie ma takiego klubu.');
  if (!(await hideClub(user.id, { id, name: dto.opponent.name }))) return fail('unavailable');
  return ok({ hidden: true });
});
