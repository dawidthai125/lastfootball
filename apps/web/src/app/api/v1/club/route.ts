import { z } from 'zod';

import { failFromAction, formOf, ok, readBody, settleAction } from '@/lib/api/http';
import { clubRoute, READ, userRoute, WRITE } from '@/lib/api/route';
import { clubView } from '@/lib/api/view';
import { createClub } from '@/lib/club/actions';
import { getManagerClub } from '@/lib/club/get-manager-club';

export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  name: z.string().max(100),
  shortName: z.string().max(20),
  primaryColor: z.string().max(20),
  secondaryColor: z.string().max(20),
  crestTemplateId: z.string().max(60),
});

export const GET = clubRoute(READ, async ({ club }) => ok({ club: clubView(club) }), {
  beforeFirstMatch: true,
});

/** An account that already has a club gets that club back, so a repeated call is safe. */
export const POST = userRoute(WRITE, async ({ request }) => {
  const body = await readBody(request, Body);
  if ('refusal' in body) return body.refusal;
  const result = await settleAction(() => createClub({ error: null }, formOf(body.value)));
  if (result !== 'redirected') return failFromAction(result.error ?? 'Nie udało się.');
  const club = await getManagerClub();
  return ok({ club: club ? clubView(club) : null }, 201);
});
