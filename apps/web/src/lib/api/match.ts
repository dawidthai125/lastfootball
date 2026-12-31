import type { ClubDto } from '@/lib/club/types';
import { getFixtureByIdForClub } from '@/lib/fixtures';
import type { FixtureDto } from '@/lib/fixtures/types';
import { prepareHumanLive } from '@/lib/league/human-league-store';
import { dropKickoff, enterMatch, openMatchOf, OPEN_MATCH_ERROR } from '@/lib/match/kickoff-store';
import { upcomingKickoffSentence } from '@/lib/match/upcoming-kickoff-block';
import { listClubPlayers } from '@/lib/squad/get-players';
import { lineupProblem } from '@/lib/squad/lineup-problem';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Null for a wrong id and for a match of another club alike. */
export async function findOwnMatch(club: ClubDto, id: string | undefined) {
  return id && UUID.test(id) ? getFixtureByIdForClub(club.id, id) : null;
}

const IN_PROGRESS = 'Ten mecz trwa na stronie. Dokończ go w przeglądarce.';
const UNREAD = 'Nie udało się odczytać meczu. Spróbuj ponownie.';

/** Why this match cannot start now, in the order the site checks it. Changes nothing. */
export async function matchBlock(club: ClubDto, dto: FixtureDto): Promise<string | null> {
  if (dto.status === 'played') return 'Ten mecz jest już rozegrany.';
  if (dto.status !== 'upcoming') return 'Ten mecz nie jest jeszcze otwarty.';
  const sentence = await upcomingKickoffSentence(dto.id);
  if (sentence) return sentence;
  // The shared match plays the line-ups locked for both clubs, and starts from the league page.
  if (dto.competition === 'human') return null;
  const open = await openMatchOf(club.id);
  if (open === 'unknown') return UNREAD;
  if (open) return open === dto.id ? IN_PROGRESS : OPEN_MATCH_ERROR;
  return lineupProblem(club.id, await listClubPlayers(club.id));
}

/** Last step before the shared action plays the match. Null when the way is clear. */
export async function prepareMatch(club: ClubDto, dto: FixtureDto): Promise<string | null> {
  const block = await matchBlock(club, dto);
  if (block) return block;
  if (dto.competition === 'human') return (await prepareHumanLive(club, dto)).block;
  const entry = await enterMatch(club.id, dto.id);
  if (entry.kind === 'error') return UNREAD;
  if (entry.kind === 'other') return OPEN_MATCH_ERROR;
  if (entry.kind === 'resume') return IN_PROGRESS;
  // Opened in a browser but never started: the copy may hold an older line-up.
  if (entry.replaces && !(await dropKickoff(club.id, entry.replaces))) return UNREAD;
  return null;
}
