import { fail, ok } from '@/lib/api/http';
import { userRoute, WRITE } from '@/lib/api/route';
import { showClub } from '@/lib/moderation/hidden-clubs';

export const dynamic = 'force-dynamic';

/** Shows the club again. The id only picks a row of the caller's own list. */
export const DELETE = userRoute(WRITE, async ({ user, params }) =>
  (await showClub(user.id, params.id ?? '')) ? ok({ hidden: false }) : fail('unavailable'),
);
