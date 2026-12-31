import { ok } from '@/lib/api/http';
import { READ, userRoute } from '@/lib/api/route';
import { clubView } from '@/lib/api/view';
import { loadEmailGate } from '@/lib/auth/email-confirm';
import { linkedProviders } from '@/lib/auth/social/accounts';
import { getManagerClub } from '@/lib/club/get-manager-club';

export const dynamic = 'force-dynamic';

/** First call after the start: tells the app which screen comes next. */
export const GET = userRoute(READ, async ({ user }) => {
  const [club, gate, linked] = await Promise.all([
    getManagerClub(),
    loadEmailGate(user.id),
    linkedProviders(user.id),
  ]);
  return ok({
    email: user.email ?? null,
    emailConfirmed: gate.confirmed,
    /** Apple or Google can confirm the deletion of the account instead of the password. */
    linked,
    matchesBlocked: gate.matchesBlocked,
    step: !club ? 'create_club' : !club.firstMatchCompletedAt ? 'first_match' : 'ready',
    club: club ? clubView(club) : null,
  });
});
