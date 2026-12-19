import { z } from 'zod';

import { failFromAction, formOf, ok, readBody } from '@/lib/api/http';
import { clubRoute, READ, WRITE } from '@/lib/api/route';
import { countPlayedInList, listClubFixtures, unlockPlayedCount } from '@/lib/fixtures';
import { listClubPlayers } from '@/lib/squad/get-players';
import { resolveClubTraining } from '@/lib/training';
import { runTrainingSession } from '@/lib/training/actions';

export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  focusId: z.enum(['tactics', 'technique', 'physical', 'regeneration']),
  intensityId: z.enum(['light', 'normal', 'high']),
});

export const GET = clubRoute(READ, async ({ club }) => {
  const [fixtures, activePlayers] = await Promise.all([
    listClubFixtures(club.id),
    listClubPlayers(club.id),
  ]);
  const training = resolveClubTraining({
    clubId: club.id,
    playedCount: unlockPlayedCount(
      countPlayedInList(fixtures.filter((f) => f.competition === 'league')),
      club.seasonNumber,
    ),
    lastTrainingOn: club.lastTrainingOn,
    activePlayers,
  });
  return ok({
    canTrain: training.canTrain,
    lockReason: training.lockReason,
    playedCount: training.playedCount,
    playedRequired: training.playedRequired,
    lastTrainingOn: training.lastTrainingOn,
    readiness: training.readiness,
    focuses: training.focuses,
    intensities: training.intensities,
    defaults: training.defaults,
  });
});

export const POST = clubRoute(WRITE, async ({ request }) => {
  const body = await readBody(request, Body);
  if ('refusal' in body) return body.refusal;
  const result = await runTrainingSession({}, formOf(body.value));
  if (!result.ok) return failFromAction(result.error ?? 'Nie udało się przeprowadzić treningu.');
  return ok({ skipped: result.skipped === true, summary: result.summary ?? null });
});
