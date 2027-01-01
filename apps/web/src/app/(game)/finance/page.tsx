import { redirect } from 'next/navigation';

import { FinanceView } from '@/components/finance/FinanceView';
import { loadAcademyUpkeep } from '@/lib/academy/read-level';
import { readClubBuild } from '@/lib/club/read-build';
import { getManagerClub } from '@/lib/club/get-manager-club';
import { resolveClubFinance } from '@/lib/finance';
import { listClubFinanceMovements, SEASON_MOVEMENTS } from '@/lib/finance/get-movements';
import { resolveSeasonOutlook, seasonOutlookCopy } from '@/lib/finance/season-outlook';
import { countPlayedInList, ensureClubFixtures } from '@/lib/fixtures';
import { listClubPlayers } from '@/lib/squad/get-players';
import { matchWageDue } from '@/lib/squad/truth';
import { staffPay } from '@/lib/training/staff';
import { filterSeniorPlayers } from '@/lib/squad/types';
import { ticketPricePercent } from '@/lib/stadium/ticket-price';
import { createClient } from '@/lib/supabase/server';

/**
 * Club finances — fed only by resolveClubFinance() (LFE-ECONOMY-01).
 * Presentation: LFE-UI-EVOLUTION-01H decision-first FinanceView.
 */
export default async function FinancePage() {
  const club = await getManagerClub();
  if (!club) redirect('/welcome');

  const supabase = await createClient();
  const [movements, players, upkeep, build] = await Promise.all([
    listClubFinanceMovements(club.id, SEASON_MOVEMENTS),
    listClubPlayers(club.id),
    loadAcademyUpkeep(supabase, club.id),
    readClubBuild(supabase, club.id),
  ]);
  const wages = matchWageDue(filterSeniorPlayers(players)) + staffPay(club.staffLevel);
  const finance = resolveClubFinance(club, movements, wages, upkeep);
  const fixtures = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const playedCount = countPlayedInList(fixtures.filter((f) => f.competition === 'league'));
  const outlook = seasonOutlookCopy(
    resolveSeasonOutlook({
      cash: club.cashBalance,
      movements,
      fixtures,
      wages,
      upkeep,
      leagueTier: club.leagueTier,
      standsLevel: build.levels.stands,
      pricePercent: ticketPricePercent(build.ticketPrice, build.fanMood),
    }),
  );

  return (
    <FinanceView
      outlook={outlook}
      finance={finance}
      transferWindowOpen={club.transferWindowOpen}
      playedCount={playedCount}
    />
  );
}
