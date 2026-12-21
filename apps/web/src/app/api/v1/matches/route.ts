import { ok } from '@/lib/api/http';
import { clubRoute, READ } from '@/lib/api/route';
import { matchView } from '@/lib/api/view';
import { ensurePlayerCupTie } from '@/lib/cup/ensure-cup-tie';
import { ensureClubFixtures } from '@/lib/fixtures';
import { pickCalendarHero } from '@/lib/fixtures/calendar-hero';
import { hiddenClubIds } from '@/lib/moderation/hidden-clubs';
import { upcomingKickoffSentence } from '@/lib/match/upcoming-kickoff-block';

export const dynamic = 'force-dynamic';

export const GET = clubRoute(READ, async ({ club, user }) => {
  const hidden = hiddenClubIds(user.id);
  const seeded = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const fixtures = await ensurePlayerCupTie(club, seeded);
  const next = pickCalendarHero(
    fixtures.map((f) => ({ ...f, day: f.matchday })),
    'ALL',
  );
  return ok({
    matches: await hidden.then((ids) => fixtures.map((fixture) => matchView(fixture, club, ids))),
    nextMatchId: next?.id ?? null,
    nextMatchBlock: next ? await upcomingKickoffSentence(next.id) : null,
  });
});
