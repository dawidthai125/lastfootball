import { redirect } from 'next/navigation';

import { StadiumView } from '@/components/stadium/StadiumView';
import { TicketPricePanel } from '@/components/stadium/TicketPricePanel';
import { readClubBuild } from '@/lib/club/read-build';
import { getManagerClub } from '@/lib/club/get-manager-club';
import { createClient } from '@/lib/supabase/server';
import { ensureClubFixtures } from '@/lib/fixtures';
import type { FixtureDto } from '@/lib/fixtures/types';
import { resolveClubStadium, type HomeMatchOutcome } from '@/lib/stadium';

function homeOutcome(fixture: FixtureDto): HomeMatchOutcome | null {
  if (fixture.homeScore == null || fixture.awayScore == null) return null;
  const home = fixture.homeScore;
  const away = fixture.awayScore;
  if (home > away) return 'win';
  if (home < away) return 'loss';
  return 'draw';
}

/**
 * Stadium — fed only by resolveClubStadium() (LFE-STADIUM-01 · D109).
 */
export default async function StadiumPage() {
  const club = await getManagerClub();
  if (!club) redirect('/welcome');

  const fixtures = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const homePlayed = fixtures
    .filter((f) => f.competition === 'league' && f.isHome && f.status === 'played')
    .sort((a, b) => {
      const aT = a.playedAt ?? '';
      const bT = b.playedAt ?? '';
      if (aT !== bT) return aT < bT ? 1 : -1;
      return b.matchday - a.matchday;
    });
  const lastHome = homePlayed[0] ?? null;

  const stadium = resolveClubStadium({
    clubName: club.name,
    seasonPhase: club.seasonPhase,
    lastHomeOutcome: lastHome ? homeOutcome(lastHome) : null,
    homePlayedCount: homePlayed.length,
  });

  const supabase = await createClient();
  const build = await readClubBuild(supabase, club.id);

  return (
    <StadiumView stadium={stadium} ground={build.levels} cash={club.cashBalance}>
      <TicketPricePanel price={build.ticketPrice} fanMood={build.fanMood} />
    </StadiumView>
  );
}
