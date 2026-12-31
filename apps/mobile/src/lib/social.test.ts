import { beforeEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => ({
  opened: [] as string[],
  answer: { type: 'dismiss' } as { type: string; url?: string },
}));

vi.mock('./config', () => ({ SITE_URL: 'https://site.test' }));
vi.mock('expo-web-browser', () => ({
  openAuthSessionAsync: async (url: string) => {
    browser.opened.push(url);
    return browser.answer;
  },
}));
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { BASE64: 'base64' },
  getRandomBytes: (size: number) => crypto.getRandomValues(new Uint8Array(size)),
  digestStringAsync: async (_algorithm: string, text: string) => sha256(text),
}));

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

import { redirectSystemPath } from '../app/+native-intent';
import { askProvider } from './social';

const answer = (query: string) => {
  browser.answer = { type: 'success', url: `lastfootball://auth?${query}` };
};

beforeEach(() => {
  browser.opened = [];
  browser.answer = { type: 'dismiss' };
});

describe('sign-in through the browser', () => {
  it('sends only the hash of the verifier it keeps', async () => {
    answer('code=abc_-1');
    const proof = await askProvider('apple', 'login');
    expect(proof?.code).toBe('abc_-1');
    expect(proof?.verifier).toMatch(/^[0-9a-f]{64}$/);
    const challenge = (await sha256(proof!.verifier))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
    expect(browser.opened).toEqual([
      `https://site.test/auth/oauth/apple/start?challenge=${challenge}`,
    ]);
  });

  it('asks for a confirmation, not a sign-in, before a deletion', async () => {
    await askProvider('google', 'delete');
    expect(browser.opened[0]).toMatch(/&po=usuniecie$/);
  });

  it('stays quiet when the player stops, and explains a refusal', async () => {
    expect(await askProvider('google', 'login')).toBeNull();
    answer('error=przerwane');
    expect(await askProvider('google', 'login')).toBeNull();
    answer('error=niepolaczone');
    await expect(askProvider('google', 'delete')).rejects.toThrow('nie jest połączone');
    answer('error=cokolwiek');
    await expect(askProvider('google', 'login')).rejects.toThrow('Nie udało się zalogować');
  });

  it('opens no screen for the way back', () => {
    expect(redirectSystemPath({ path: 'lastfootball://auth?code=a', initial: false })).toBeNull();
    expect(redirectSystemPath({ path: 'lastfootball://auth?code=a', initial: true })).toBe('/');
    expect(redirectSystemPath({ path: 'lastfootball://shop', initial: false })).toBe(
      'lastfootball://shop',
    );
  });
});
