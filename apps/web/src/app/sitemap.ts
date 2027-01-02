import type { MetadataRoute } from 'next';

const SITE = 'https://www.lastfootball.pl';

/** Only the public pages that search may show. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE}/` }, { url: `${SITE}/jak-grac` }];
}
