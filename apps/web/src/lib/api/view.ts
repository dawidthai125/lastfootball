import type { Session } from '@supabase/supabase-js';

import { crestSvg, isCrestPattern, kitSvg } from '@/lib/club/look';
import type { ClubDto } from '@/lib/club/types';
import { toUiFixture } from '@/lib/fixtures/to-ui-fixture';
import type { FixtureDto } from '@/lib/fixtures/types';
import { resolveLeagueTierLabel } from '@/lib/league/league-tier';
import { playerRivalId, withoutHiddenName } from '@/lib/moderation/hidden-clubs';
import type { SquadPlayerDto } from '@/lib/squad/types';

/** What the phone gets. Fields are named one by one, so nothing new leaks by accident. */

export function sessionView(session: Session) {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at ?? Math.floor(Date.now() / 1000) + session.expires_in,
  };
}

export function clubView(club: ClubDto) {
  return {
    id: club.id,
    name: club.name,
    shortName: club.shortName,
    primaryColor: club.primaryColor,
    secondaryColor: club.secondaryColor,
    crestTemplateId: club.crestTemplateId,
    kitPattern: club.kitPattern ?? 'plain',
    /** Drawn crest of the pack; null = one of the bundled crests. */
    crestSvg: isCrestPattern(club.crestTemplateId)
      ? crestSvg(club.crestTemplateId, club.primaryColor, club.secondaryColor, club.shortName)
      : null,
    kitSvg: kitSvg(club.kitPattern, club.primaryColor, club.secondaryColor),
    cashBalance: club.cashBalance,
    seasonNumber: club.seasonNumber,
    seasonPhase: club.seasonPhase,
    leagueTier: club.leagueTier,
    leagueLabel: resolveLeagueTierLabel(club.leagueTier),
    firstMatchCompleted: club.firstMatchCompletedAt !== null,
  };
}

export function playerView(player: SquadPlayerDto) {
  return {
    id: player.id,
    name: player.name,
    shortName: player.shortName,
    shirtNumber: player.shirtNumber,
    position: player.position,
    age: player.age,
    skill: player.skill,
    form: player.form,
    energy: player.energy,
    morale: player.morale ?? null,
    status: player.status,
    injuryMatches: player.injuryMatches ?? 0,
    suspensionMatches: player.suspensionMatches ?? 0,
    onLoan: player.onLoan === true,
    starter: player.starter,
    captain: player.captain,
    potentialLabel: player.potentialLabel,
    attributes: player.attributes,
  };
}

export function matchView(source: FixtureDto, club: ClubDto, hidden: ReadonlySet<string>) {
  const dto = withoutHiddenName(source, hidden);
  const rivalId = playerRivalId(dto);
  const fixture = toUiFixture(dto, club);
  return {
    id: dto.id,
    round: fixture.whenLabel,
    competition: dto.competition,
    competitionLabel: fixture.competitionLabel,
    opponent: {
      name: dto.opponent.name,
      shortName: dto.opponent.shortName,
      /** Only for a club of another player: it can be reported and hidden. */
      playerClubId: rivalId,
      hidden: rivalId !== null && hidden.has(rivalId),
    },
    isHome: dto.isHome,
    stadium: fixture.stadium,
    status: dto.status,
    homeScore: dto.homeScore,
    awayScore: dto.awayScore,
    playedAt: dto.playedAt,
    note: fixture.matchNote ?? null,
  };
}
