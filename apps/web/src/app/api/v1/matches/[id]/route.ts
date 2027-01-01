import { fail, ok } from '@/lib/api/http';
import { findOwnMatch, isMatchGoing, matchBlock } from '@/lib/api/match';
import { clubRoute, READ } from '@/lib/api/route';
import { matchView } from '@/lib/api/view';
import { hiddenClubIds } from '@/lib/moderation/hidden-clubs';

export const dynamic = 'force-dynamic';

export const GET = clubRoute(READ, async ({ club, user, params }) => {
  const dto = await findOwnMatch(club, params.id);
  if (!dto) return fail('not_found', 'Nie znaleziono meczu.');
  return ok({
    match: matchView(dto, club, await hiddenClubIds(user.id)),
    block: dto.status === 'played' ? null : await matchBlock(club, dto),
    going: await isMatchGoing(club, dto),
  });
});
