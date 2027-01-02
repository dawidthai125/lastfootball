import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ShopView } from './ShopView';
import type { ClubDto } from '@/lib/club/types';

const club = {
  name: 'Klub',
  shortName: 'KLB',
  primaryColor: '#123456',
  secondaryColor: '#ffffff',
} as ClubDto;

describe('ShopView', () => {
  it('marks what the account has and links to both stores', () => {
    const html = renderToStaticMarkup(createElement(ShopView, { club, owned: ['crest_pack'] }));
    expect(html.match(/>Masz</g)).toHaveLength(1);
    expect(html).toContain('play.google.com');
    expect(html).toContain('apps.apple.com');
    expect(html).not.toMatch(/\d,\d\d zł/);
  });

  it('claims nothing when the purchases could not be read', () => {
    const html = renderToStaticMarkup(createElement(ShopView, { club, owned: null }));
    expect(html).not.toContain('>Masz<');
    expect(html).toContain('Nie udało się sprawdzić');
  });
});
