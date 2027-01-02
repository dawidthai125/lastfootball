import type { Metadata } from 'next';

import { LandingPage } from '@/components/landing/LandingPage';
import { APP_STORES, APPLE_APP_ID } from '@/lib/app-stores';

const TITLE = 'Last Football: darmowy menedżer piłkarski online';
const DESCRIPTION =
  'Załóż klub, ustaw taktykę, trenuj zawodników i graj w lidze z innymi. Za darmo, po polsku, w przeglądarce i w aplikacji na Androida i iPhone’a.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/',
    siteName: 'Last Football',
    locale: 'pl_PL',
    type: 'website',
    images: [{ url: '/social-preview.png', width: 1200, height: 630, alt: 'LastFootball' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/social-preview.png'],
  },
  itunes: { appId: APPLE_APP_ID },
};

/** What search engines may show about the game. No ratings: there are none yet. */
const GAME_DATA = {
  '@context': 'https://schema.org',
  '@type': ['VideoGame', 'MobileApplication'],
  name: 'Last Football',
  url: 'https://www.lastfootball.pl/',
  description: DESCRIPTION,
  inLanguage: 'pl',
  genre: 'Menedżer piłkarski',
  applicationCategory: 'GameApplication',
  operatingSystem: 'Android, iOS, przeglądarka',
  sameAs: Object.values(APP_STORES).map((store) => store.href),
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
};

/** Public Landing — LFE-LANDING-01 (UI P0 marketing home). */
export default function MarketingHomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(GAME_DATA) }}
      />
      <LandingPage />
    </>
  );
}
