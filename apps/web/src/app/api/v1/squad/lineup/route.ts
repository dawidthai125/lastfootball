import { z } from 'zod';

import { failFromAction, formOf, ok, readBody } from '@/lib/api/http';
import { clubRoute, WRITE } from '@/lib/api/route';
import { FIRST_MATCH_ID } from '@/lib/first-match/constants';
import { saveStartingXi } from '@/lib/squad/actions';

export const dynamic = 'force-dynamic';

/** Player ids are short texts such as `s-b1e814e2-0`, not UUIDs. No commas: the action splits by them. */
const PlayerId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const Body = z.strictObject({ starterIds: z.array(PlayerId).length(11) });

/** One line-up for every match, as on the site. The action checks that all eleven are ours. */
export const PUT = clubRoute(
  WRITE,
  async ({ request }) => {
    const body = await readBody(request, Body);
    if ('refusal' in body) return body.refusal;
    const result = await saveStartingXi(
      {},
      // The action only uses the match to refresh site pages.
      formOf({ matchId: FIRST_MATCH_ID, starterIds: body.value.starterIds.join(',') }),
    );
    return result.ok ? ok({ saved: true }) : failFromAction(result.error ?? 'Nie udało się.');
  },
  { beforeFirstMatch: true },
);
