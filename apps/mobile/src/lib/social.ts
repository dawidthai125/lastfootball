import {
  CryptoDigestAlgorithm,
  CryptoEncoding,
  digestStringAsync,
  getRandomBytes,
} from 'expo-crypto';
import { openAuthSessionAsync } from 'expo-web-browser';

import { ApiError } from './api';
import { SITE_URL } from './config';
import type { SocialProvider } from './types';

/** The site sends the player back here. `scheme` in app.json. */
export const RETURN_URL = 'lastfootball://auth';

export const PROVIDER_NAME: Record<SocialProvider, string> = { apple: 'Apple', google: 'Google' };

/** One-time proof for the server. The verifier never leaves the app before that. */
export type SocialProof = { readonly code: string; readonly verifier: string };

const ERRORS: Record<string, string> = {
  'bez-emaila': 'To konto nie podało potwierdzonego adresu e-mail. Zaloguj się hasłem.',
  'inne-konto': 'Konto gry z tym adresem jest już połączone z innym kontem u tego dostawcy.',
  niepolaczone: 'To konto nie jest połączone z Twoim kontem gry.',
  wygaslo: 'To trwało zbyt długo. Spróbuj ponownie.',
};

/** The code in the address the site opened, null when the player stopped it. */
export function codeFrom(url: string): string | null {
  const field = (name: string) => new RegExp(`[?&]${name}=([A-Za-z0-9_-]+)`).exec(url)?.[1];
  const code = field('code');
  if (code) return code;
  const error = field('error');
  if (error === 'przerwane') return null;
  throw new ApiError(
    'social',
    (error && ERRORS[error]) || 'Nie udało się zalogować. Spróbuj ponownie.',
    0,
  );
}

/**
 * Opens Apple or Google in the system browser: the app sees neither the password nor the page.
 * Null when the player closed it.
 */
export async function askProvider(
  provider: SocialProvider,
  purpose: 'login' | 'delete',
): Promise<SocialProof | null> {
  const verifier = Array.from(getRandomBytes(32), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const digest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: CryptoEncoding.BASE64,
  });
  const challenge = digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const result = await openAuthSessionAsync(
    `${SITE_URL}/auth/oauth/${provider}/start?challenge=${challenge}${purpose === 'delete' ? '&po=usuniecie' : ''}`,
    RETURN_URL,
  );
  if (result.type !== 'success') return null;
  const code = codeFrom(result.url);
  return code ? { code, verifier } : null;
}
