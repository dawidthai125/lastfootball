import { fail, ok } from '@/lib/api/http';
import { PANELS } from '@/lib/api/panels';
import { clubRoute, READ } from '@/lib/api/route';
import { hiddenClubIds } from '@/lib/moderation/hidden-clubs';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** One screen of the club, ready to be drawn. */
export const GET = clubRoute(READ, async ({ club, request, params }) => {
  const load = PANELS.get(params.name ?? '');
  if (!load) return fail('not_found');
  const [supabase, hidden] = await Promise.all([createClient(), hiddenClubIds(club.ownerId)]);
  const panel = await load({ club, supabase, hidden, query: new URL(request.url).searchParams });
  return 'block' in panel ? fail('conflict', panel.block) : ok(panel);
});
