import { FORMATION_CODES } from '@lastfootball/lfe';
import { z } from 'zod';

import { fail, failFromAction, formOf, ok, readBody } from '@/lib/api/http';
import { findOwnMatch, prepareMatch } from '@/lib/api/match';
import { clubRoute, WRITE } from '@/lib/api/route';
import { completeFirstMatch } from '@/lib/first-match/actions';
import { FIRST_MATCH_ID } from '@/lib/first-match/constants';
import { completeFixture } from '@/lib/fixtures/complete-fixture';
import { MANAGER_LOG_MAX } from '@/lib/match/manager-commands';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const Body = z.strictObject({
  formation: z.enum(FORMATION_CODES).optional(),
  /** Decisions of a match that was led live. Without them a stored match ends as it stands. */
  log: z.array(z.unknown()).max(MANAGER_LOG_MAX).optional(),
});

const MAX_LOG_BODY = 70_000;

export const POST = clubRoute(
  WRITE,
  async ({ request, club, params }) => {
    const body = await readBody(request, Body, MAX_LOG_BODY);
    if ('refusal' in body) return body.refusal;
    const sent = body.value.log ? JSON.stringify(body.value.log) : null;

    if (params.id === FIRST_MATCH_ID) {
      if (club.firstMatchCompletedAt) return fail('conflict', 'Ten mecz jest już rozegrany.');
      const first = await completeFirstMatch(
        { error: null },
        formOf({ managerLog: sent ?? '[]', stay: '1' }),
      );
      return first.error
        ? failFromAction(first.error)
        : ok({ score: first.score ?? null, isHome: true });
    }
    if (!club.firstMatchCompletedAt) return fail('first_match');

    const dto = await findOwnMatch(club, params.id);
    if (!dto) return fail('not_found', 'Nie znaleziono meczu.');
    if (dto.status === 'played' && dto.homeScore !== null && dto.awayScore !== null) {
      // A repeated call after a lost answer must not look like a failure.
      return ok({ score: { home: dto.homeScore, away: dto.awayScore }, isHome: dto.isHome });
    }
    const ready = await prepareMatch(club, dto);
    if ('block' in ready) return fail('conflict', ready.block);
    const result = await completeFixture(
      {},
      formOf({
        fixtureId: dto.id,
        managerLog: sent ?? JSON.stringify(ready.log),
        ...(body.value.formation ? { shape: body.value.formation } : {}),
        stay: '1',
      }),
    );
    if (!result.saved) return failFromAction(result.error ?? 'Nie udało się rozegrać meczu.');
    return ok({ score: result.score ?? null, isHome: dto.isHome });
  },
  { beforeFirstMatch: true },
);
