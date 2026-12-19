import { ok } from '@/lib/api/http';
import { READ, userRoute } from '@/lib/api/route';
import { clubView } from '@/lib/api/view';
import { loadEmailGate } from '@/lib/auth/email-confirm';
import { getManagerClub } from '@/lib/club/get-manager-club';

export const dynamic = 'force-dynamic';

/** First call after the start: tells the app which screen comes next. */
export const GET = userRoute(READ, async ({ user }) => {
  const [club, gate] = await Promise.all([getManagerClub(), loadEmailGate(user.id)]);
  return ok({
    email: user.email ?? null,
    emailConfirmed: gate.confirmed,
    matchesBlocked: gate.matchesBlocked,
    step: !club ? 'create_club' : !club.firstMatchCompletedAt ? 'first_match' : 'ready',
    club: club ? clubView(club) : null,
  });
});
