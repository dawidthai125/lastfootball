import { fail, ok } from '@/lib/api/http';
import { READ, userRoute } from '@/lib/api/route';
import { listHiddenClubs } from '@/lib/moderation/hidden-clubs';

export const dynamic = 'force-dynamic';

export const GET = userRoute(READ, async ({ user }) => {
  const clubs = await listHiddenClubs(user.id);
  return clubs ? ok({ clubs }) : fail('unavailable');
});
