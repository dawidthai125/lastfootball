import type { NextResponse } from 'next/server';
import { z } from 'zod';

import { fail, ok, readBody } from '@/lib/api/http';
import {
  giveOrder,
  isFirstMatchId,
  liveConflict,
  liveTimeline,
  openLiveSource,
} from '@/lib/api/live';
import { findOwnMatch } from '@/lib/api/match';
import { clubRoute, LIVE } from '@/lib/api/route';
import type { ClubDto } from '@/lib/club/types';
import type { FixtureDto } from '@/lib/fixtures/types';
import { saveMatchProgress } from '@/lib/match/kickoff-store';
import { MANAGER_LOG_MAX, parseManagerLog, LIVE_SUB_LIMIT } from '@/lib/match/manager-commands';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_LOG_BODY = 70_000;
const Tick = z.number().int().min(0).max(20_000);
const Log = z.array(z.unknown()).max(MANAGER_LOG_MAX);
const Open = z.strictObject({
  tick: Tick.optional(),
  log: Log.optional(),
  order: z
    .strictObject({
      c: z.string().max(20),
      o: z.string().max(80).optional(),
      i: z.string().max(80).optional(),
    })
    .optional(),
});
const Progress = z.strictObject({ tick: Tick, log: Log });

/** The fixture, null for the first match, or the refusal. */
async function target(
  club: ClubDto,
  id: string | undefined,
): Promise<{ readonly refusal: NextResponse } | { readonly dto: FixtureDto | null }> {
  if (isFirstMatchId(id)) {
    return club.firstMatchCompletedAt
      ? { refusal: fail('conflict', 'Ten mecz jest już rozegrany.') }
      : { dto: null };
  }
  if (!club.firstMatchCompletedAt) return { refusal: fail('first_match') };
  const dto = await findOwnMatch(club, id);
  if (!dto) return { refusal: fail('not_found', 'Nie znaleziono meczu.') };
  if (dto.status === 'played') {
    return { refusal: fail('conflict', 'Ten mecz jest już rozegrany.') };
  }
  if (dto.status !== 'upcoming') {
    return { refusal: fail('conflict', 'Ten mecz nie jest jeszcze otwarty.') };
  }
  return { dto };
}

/**
 * Starts the match or goes back into it. With an order the match is played again from the order
 * on. The phone gets pictures and sentences; the result is counted once more at the end.
 */
export const POST = clubRoute(
  LIVE,
  async ({ request, club, params }) => {
    const body = await readBody(request, Open, MAX_LOG_BODY);
    if ('refusal' in body) return body.refusal;
    const found = await target(club, params.id);
    if ('refusal' in found) return found.refusal;
    const { tick, order } = body.value;
    const sent = body.value.log ? parseManagerLog(JSON.stringify(body.value.log)) : [];
    if (!sent) return fail('bad_request');

    const opened = await openLiveSource(club, found.dto);
    if ('block' in opened) return fail('conflict', opened.block);
    const { source } = opened;
    if (!order) {
      const log = source.stored ? source.stored.log : source.watchOnly ? [] : sent;
      const from = source.stored ? source.stored.tick : source.watchOnly ? 0 : (tick ?? 0);
      const view = liveTimeline(source, log, from);
      source.session.dispose();
      return ok(view);
    }
    if (source.watchOnly) {
      source.session.dispose();
      return fail('conflict', 'W Lidze ludzi oba kluby oglądają ten sam mecz.');
    }
    if (tick === undefined) return fail('bad_request');
    if (sent.length >= MANAGER_LOG_MAX - LIVE_SUB_LIMIT) {
      return fail('rejected', 'W tym meczu wydano już za dużo poleceń.');
    }
    const given = giveOrder(source, sent, tick, order);
    source.session.dispose();
    if ('error' in given) return fail('rejected', given.error);
    if (found.dto && !(await saveMatchProgress(club.id, found.dto.id, tick, given.log))) {
      return liveConflict();
    }
    const again = await openLiveSource(club, found.dto);
    if ('block' in again) return fail('conflict', again.block);
    const view = liveTimeline(again.source, given.log, tick);
    again.source.session.dispose();
    return ok(view);
  },
  { beforeFirstMatch: true },
);

/** How far the match is, so it can be resumed but not started again. */
export const PUT = clubRoute(
  LIVE,
  async ({ request, club, params }) => {
    const body = await readBody(request, Progress, MAX_LOG_BODY);
    if ('refusal' in body) return body.refusal;
    const log = parseManagerLog(JSON.stringify(body.value.log));
    if (!log) return fail('bad_request');
    // The first match is short and is kept on the phone only.
    if (isFirstMatchId(params.id)) return ok({ saved: true });
    const dto = await findOwnMatch(club, params.id);
    if (!dto) return fail('not_found', 'Nie znaleziono meczu.');
    return (await saveMatchProgress(club.id, dto.id, body.value.tick, log))
      ? ok({ saved: true })
      : liveConflict();
  },
  { beforeFirstMatch: true },
);
