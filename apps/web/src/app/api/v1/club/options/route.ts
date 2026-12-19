import { ok } from '@/lib/api/http';
import { READ, userRoute } from '@/lib/api/route';
import { COLOR_PRESETS, CREST_TEMPLATES } from '@/lib/club/catalog';

export const dynamic = 'force-dynamic';

export const GET = userRoute(READ, async () =>
  ok({
    colors: COLOR_PRESETS,
    crests: CREST_TEMPLATES.map(({ id, label, src }) => ({ id, label, src })),
  }),
);
