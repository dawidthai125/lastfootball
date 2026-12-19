import { ok } from '@/lib/api/http';
import { clubRoute, READ } from '@/lib/api/route';
import { matchView } from '@/lib/api/view';
import { ensurePlayerCupTie } from '@/lib/cup/ensure-cup-tie';
import { ensureClubFixtures } from '@/lib/fixtures';
import { pickCalendarHero } from '@/lib/fixtures/calendar-hero';
import { upcomingKickoffSentence } from '@/lib/match/upcoming-kickoff-block';

export const dynamic = 'force-dynamic';

export const GET = clubRoute(READ, async ({ club }) => {
  const seeded = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const fixtures = await ensurePlayerCupTie(club, seeded);
  const next = pickCalendarHero(
    fixtures.map((f) => ({ ...f, day: f.matchday })),
    'ALL',
  );
  return ok({
    matches: fixtures.map((fixture) => matchView(fixture, club)),
    nextMatchId: next?.id ?? null,
    nextMatchBlock: next ? await upcomingKickoffSentence(next.id) : null,
  });
});
