import { ok } from '@/lib/api/http';
import { openChallenges } from '@/lib/api/panels/start';
import { clubRoute, READ } from '@/lib/api/route';
import { matchView } from '@/lib/api/view';
import { loadEmailGate } from '@/lib/auth/email-confirm';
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
  const league = pickCalendarHero(
    fixtures.map((f) => ({ ...f, day: f.matchday })),
    'ALL',
  );
  const leagueBlock = league ? await upcomingKickoffSentence(league.id) : null;
  const ids = await hidden;
  const waiting = openChallenges(fixtures, ids);
  // When the league is done for today, a challenge that can be played now is the next match.
  const challenge = !league || leagueBlock ? waiting[0] : undefined;
  const playable =
    challenge &&
    !(await loadEmailGate(club.ownerId)).rivalsBlocked &&
    !(await upcomingKickoffSentence(challenge.id))
      ? challenge
      : null;
  // Challenges are last by number; here they would be lost under the whole season.
  const first = new Set(waiting.map((f) => f.id));
  const ordered = [...waiting, ...fixtures.filter((f) => !first.has(f.id))];
  return ok({
    matches: ordered.map((fixture) => matchView(fixture, club, ids)),
    nextMatchId: playable?.id ?? league?.id ?? null,
    nextMatchBlock: playable ? null : leagueBlock,
  });
});
