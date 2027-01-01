import { ok } from '@/lib/api/http';
import { clubRoute, READ } from '@/lib/api/route';
import { crestSvg, isCrestPattern, kitSvg, LOOK_OPTIONS, resolveLook } from '@/lib/club/look';
import { ownerPerks } from '@/lib/shop/perks';

export const dynamic = 'force-dynamic';

/** Looks to choose from. `?colors=` draws the crests and the shirts in other colours. */
export const GET = clubRoute(READ, async ({ club, request }) => {
  const perks = await ownerPerks(club.ownerId);
  const asked = new URL(request.url).searchParams.get('colors') ?? 'current';
  const shown = LOOK_OPTIONS.colors.find((c) => c.id === asked);
  const primary = shown?.primary ?? club.primaryColor;
  const secondary = shown?.secondary ?? club.secondaryColor;
  /** The same check as at saving, so a lock on the screen never lies. */
  const open = (choice: { colors?: string; crest?: string; kit?: string }) =>
    'look' in
    resolveLook(
      {
        colors: choice.colors ?? 'current',
        crest: choice.crest ?? club.crestTemplateId,
        kit: choice.kit ?? club.kitPattern ?? 'plain',
      },
      club,
      perks,
    );
  return ok({
    current: {
      colors: 'current',
      crest: club.crestTemplateId,
      kit: club.kitPattern ?? 'plain',
    },
    colors: [
      {
        id: 'current',
        label: 'Obecne barwy',
        primary: club.primaryColor,
        secondary: club.secondaryColor,
        locked: false,
      },
      ...LOOK_OPTIONS.colors.map((c) => ({
        id: c.id,
        label: c.label,
        primary: c.primary,
        secondary: c.secondary,
        locked: !open({ colors: c.id }),
      })),
    ],
    crests: LOOK_OPTIONS.crests.map((c) => ({
      id: c.id,
      label: c.label,
      locked: !open({ crest: c.id }),
      svg: isCrestPattern(c.id) ? crestSvg(c.id, primary, secondary, club.shortName) : null,
    })),
    kits: LOOK_OPTIONS.kits.map((k) => ({
      id: k.id,
      label: k.label,
      locked: !open({ kit: k.id }),
      svg: kitSvg(k.id, primary, secondary),
    })),
  });
});
