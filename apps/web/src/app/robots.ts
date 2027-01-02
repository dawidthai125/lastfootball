import type { MetadataRoute } from 'next';

const SITE = 'https://www.lastfootball.pl';

/** Pages that must stay out of search carry their own noindex, so nothing is blocked here. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE}/sitemap.xml` };
}
