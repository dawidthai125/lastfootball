import { z } from 'zod';

import { fail, failFromAction, formOf, ok, readBody } from '@/lib/api/http';
import { findOwnMatch } from '@/lib/api/match';
import { clubRoute, WRITE } from '@/lib/api/route';
import { playerRivalId } from '@/lib/moderation/hidden-clubs';
import { reportClub } from '@/lib/moderation/report';
import { MODERATION_INITIAL } from '@/lib/moderation/types';

export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  reason: z.enum(['name', 'cheating', 'other']),
  details: z.string().max(300).default(''),
});

/** Reports the opponent of an own match, with the same action as the site. */
export const POST = clubRoute(WRITE, async ({ request, club, params }) => {
  const body = await readBody(request, Body);
  if ('refusal' in body) return body.refusal;
  const dto = await findOwnMatch(club, params.id);
  const clubId = dto && playerRivalId(dto);
  if (!clubId) return fail('not_found', 'Nie ma takiego klubu.');
  const result = await reportClub(MODERATION_INITIAL, formOf({ ...body.value, clubId }));
  if (result.error) return failFromAction(result.error);
  return ok({ message: result.info });
});
