/** Public store pages of the phone app. The only place with these addresses on the site. */
export const APP_STORES = {
  google: {
    label: 'Google Play',
    href: 'https://play.google.com/store/apps/details?id=pl.lastfootball.app',
  },
  apple: {
    label: 'App Store',
    href: 'https://apps.apple.com/pl/app/last-football/id6849497043',
  },
} as const;

export type AppStore = keyof typeof APP_STORES;

export const APPLE_APP_ID = '6849497043';

/** Products the App Store version cannot sell yet. Empty this list after Apple accepts 1.1.0. */
export const WAITING_FOR_APPLE: readonly string[] = ['crest_pack', 'kit_pack', 'manager_plus'];

/** Which store serves this phone. Null for a computer. */
export function phoneStore(userAgent: string): AppStore | null {
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'apple';
  return /Android/.test(userAgent) ? 'google' : null;
}
