import { fail, ok } from '@/lib/api/http';
import { findOwnMatch, isMatchGoing, matchBlock } from '@/lib/api/match';
import { clubRoute, READ } from '@/lib/api/route';
import { matchView } from '@/lib/api/view';
import { loadRivalReport } from '@/lib/match/load-rival-report';
import { rivalReportLines } from '@/lib/match/rival-report';
import { listClubPlayers } from '@/lib/squad/get-players';
import { repairableProblem } from '@/lib/squad/lineup-problem';
import { hiddenClubIds } from '@/lib/moderation/hidden-clubs';

export const dynamic = 'force-dynamic';

export const GET = clubRoute(READ, async ({ club, user, params }) => {
  const dto = await findOwnMatch(club, params.id);
  if (!dto) return fail('not_found', 'Nie znaleziono meczu.');
  const view = matchView(dto, club, await hiddenClubIds(user.id));
  // The phone shows the note on the match page: before the match it is the assistant's report.
  const rival = dto.status === 'played' ? null : await loadRivalReport(club, dto).catch(() => null);
  const block = dto.status === 'played' ? null : await matchBlock(club, dto);
  const problem = block ? repairableProblem(club.id, await listClubPlayers(club.id)) : null;
  return ok({
    match: rival ? { ...view, note: rivalReportLines(rival).join('\n') } : view,
    block,
    // The phone shows a button that repairs the line-up.
    lineupFix: problem !== null && problem === block,
    going: await isMatchGoing(club, dto),
  });
});
