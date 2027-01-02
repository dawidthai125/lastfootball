/* eslint-disable @next/next/no-img-element -- drawn from the club's own colours */
import Link from 'next/link';

import { StateBanner } from '@/components/ui';
import { Panel } from '@/components/ui/Panel';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StoreLinks } from '@/components/shop/StoreLinks';
import { WAITING_FOR_APPLE } from '@/lib/app-stores';
import { crestSvg, isCrestPattern, kitSvg, LOOK_OPTIONS, svgUrl } from '@/lib/club/look';
import type { ClubDto } from '@/lib/club/types';
import { SHOP_PRODUCTS } from '@/lib/shop/catalog';

import './shop.css';

const SAMPLES = 4;

const WHERE: Record<string, { href: string; label: string }> = {
  crest_pack: { href: '/club/look', label: 'Przymierz herby' },
  kit_pack: { href: '/club/look', label: 'Przymierz barwy i stroje' },
  manager_plus: { href: '/tactics', label: 'Przejdź do taktyki' },
};

/** Pictures of the pack in this club's colours. */
function samples(id: string, club: ClubDto): string[] {
  if (id === 'crest_pack') {
    return LOOK_OPTIONS.crests
      .flatMap((c) => (isCrestPattern(c.id) ? [c.id] : []))
      .slice(0, SAMPLES)
      .map((c) => svgUrl(crestSvg(c, club.primaryColor, club.secondaryColor, club.shortName)));
  }
  if (id === 'kit_pack') {
    return LOOK_OPTIONS.kits
      .filter((k) => k.pack === 'kit_pack')
      .slice(0, SAMPLES)
      .map((k) => svgUrl(kitSvg(k.id, club.primaryColor, club.secondaryColor)));
  }
  return [];
}

/** `owned` null = the list could not be read, so nothing is claimed about purchases. */
export function ShopView({ club, owned }: { club: ClubDto; owned: readonly string[] | null }) {
  const products = SHOP_PRODUCTS.filter((p) => p.active || owned?.includes(p.id));
  return (
    <div>
      <SectionHeader title="Sklep" subtitle="Dodatki do wyglądu i wygody" />
      {owned ? null : (
        <StateBanner tone="error">
          Nie udało się sprawdzić, co już masz. Odśwież stronę za chwilę.
        </StateBanner>
      )}
      <Panel title="Jak kupić">
        <p className="lf-shop__text">
          Dodatki kupisz w aplikacji na telefon. Zaloguj się w niej na to samo konto i otwórz Sklep.
          Płacisz raz, bez abonamentu, a dodatek działa też tutaj. Cenę widzisz przed zakupem.
        </p>
        <p className="lf-shop__text">
          Żaden dodatek nie zmienia wyniku meczu, poziomu zawodników ani treningu.
        </p>
        <StoreLinks />
      </Panel>
      <ul className="lf-shop__list">
        {products.map((product) => {
          const has = owned?.includes(product.id) === true;
          const images = samples(product.id, club);
          const where = WHERE[product.id];
          return (
            <li key={product.id}>
              <Panel title={product.name} action={has ? 'Masz' : null}>
                {images.length > 0 ? (
                  <div className="lf-shop__samples" aria-hidden>
                    {images.map((src) => (
                      <img key={src} src={src} alt="" />
                    ))}
                  </div>
                ) : null}
                <p className="lf-shop__text">{product.description}</p>
                {!has && WAITING_FOR_APPLE.includes(product.id) ? (
                  <p className="lf-shop__note">
                    Teraz w aplikacji na Androida. Na iPhonie po najbliższej aktualizacji.
                  </p>
                ) : null}
                {where ? (
                  <Link href={where.href} className="lf-shop__link">
                    {where.label}
                  </Link>
                ) : null}
              </Panel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
