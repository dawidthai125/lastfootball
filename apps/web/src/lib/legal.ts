/** Operator data on the legal pages (public tax register, confirmed by the Owner 2026-11-24). */
export const OPERATOR = {
  name: 'Dawid Thai Thanh',
  address: 'ul. Poświęcka 17C/26, 51-128 Wrocław',
  nip: '8952035524',
  regon: '022517157',
  email: 'kontakt@lastfootball.pl',
  site: 'www.lastfootball.pl',
} as const;

/** Minimum age and how long letters to the contact address are kept. */
export const LEGAL = {
  minAge: 16,
  lettersMonths: 12,
  /** Terms in force since. */
  since: '4 stycznia 2027',
  /** The version in force until then. */
  previousSince: '24 listopada 2026',
  /** Privacy policy in force since; bump it with every change of its content. */
  privacySince: '4 stycznia 2027',
  /** The version in force until then. */
  previousPrivacySince: '17 grudnia 2026',
  /** Sign-in with Apple and Google, optional: described from the day it started. */
  socialSignInSince: '31 grudnia 2026',
} as const;
