export const SOCIAL_PROVIDERS = ['apple', 'google'] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export const PROVIDER_NAME: Record<SocialProvider, string> = { apple: 'Apple', google: 'Google' };

export function isSocialProvider(value: unknown): value is SocialProvider {
  return value === 'apple' || value === 'google';
}

export type SocialPurpose = 'login' | 'delete';

/** What the round trip to Apple or Google has to remember. */
export type SocialTarget = {
  readonly purpose: SocialPurpose;
  /** Set when the phone app asked: the answer goes back to it, bound to this challenge. */
  readonly challenge: string | null;
  readonly next: string | null;
};

/** What Apple or Google said, after every check. */
export type SocialProfile = {
  readonly provider: SocialProvider;
  readonly subject: string;
  readonly email: string | null;
  /** The provider runs this mailbox or checked it: enough to join it to a proven account. */
  readonly emailTrusted: boolean;
  readonly refreshToken: string | null;
};

export type SocialError =
  'przerwane' | 'nieudane' | 'bez-emaila' | 'inne-konto' | 'niepolaczone' | 'wygaslo';

export const SOCIAL_ERRORS: Record<SocialError, string> = {
  przerwane: 'Logowanie zostało przerwane.',
  nieudane: 'Nie udało się zalogować. Spróbuj ponownie.',
  'bez-emaila': 'To konto nie podało potwierdzonego adresu e-mail. Zaloguj się hasłem.',
  'inne-konto': 'Konto gry z tym adresem jest już połączone z innym kontem u tego dostawcy.',
  niepolaczone: 'To konto nie jest połączone z Twoim kontem gry.',
  wygaslo: 'To trwało zbyt długo. Spróbuj ponownie.',
};

export function socialErrorText(value: string | undefined): string | null {
  return value && Object.hasOwn(SOCIAL_ERRORS, value) ? SOCIAL_ERRORS[value as SocialError] : null;
}
