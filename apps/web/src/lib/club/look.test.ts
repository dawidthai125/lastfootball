import { describe, expect, it } from 'vitest';

import {
  CREST_PATTERNS,
  crestSvg,
  KIT_PATTERNS,
  kitSvg,
  LOOK_OPTIONS,
  resolveLook,
} from '@/lib/club/look';
import { NO_PERKS } from '@/lib/shop/perks';

const now = {
  primaryColor: '#123456',
  secondaryColor: '#FFFFFF',
  crestTemplateId: LOOK_OPTIONS.crests[0]!.id,
  kitPattern: 'plain',
};
const free = { colors: 'current', crest: now.crestTemplateId, kit: 'plain' };

describe('club look', () => {
  it('keeps the packs for their owners', () => {
    for (const choice of [
      { ...free, colors: 'black-white' },
      { ...free, crest: 'x-star' },
      { ...free, kit: 'stripes' },
    ]) {
      expect(resolveLook(choice, now, NO_PERKS)).toHaveProperty('error');
      expect(
        resolveLook(choice, now, { crestPack: true, kitPack: true, managerPlus: false }),
      ).toHaveProperty('look');
    }
    expect(resolveLook(free, now, NO_PERKS)).toEqual({ look: now });
  });

  it('refuses what is not on the list', () => {
    const all = { crestPack: true, kitPack: true, managerPlus: true };
    for (const bad of ['', '__proto__', 'constructor', '<svg>']) {
      expect(resolveLook({ ...free, crest: bad }, now, all)).toHaveProperty('error');
      expect(resolveLook({ ...free, kit: bad }, now, all)).toHaveProperty('error');
      expect(resolveLook({ ...free, colors: bad }, now, all)).toHaveProperty('error');
    }
  });

  it('draws only safe text and colours', () => {
    for (const id of Object.keys(CREST_PATTERNS) as (keyof typeof CREST_PATTERNS)[]) {
      const svg = crestSvg(id, '"><script>', null, '<b>"');
      expect(svg).not.toContain('script');
      expect(svg).toContain('>B</text>');
    }
    for (const id of Object.keys(KIT_PATTERNS)) {
      expect(kitSvg(id, '#000000', 'red" onload="')).not.toContain('onload');
    }
  });
});
