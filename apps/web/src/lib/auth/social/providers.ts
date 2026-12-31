/** Server only. Everything that is said to Apple and Google, and the checks of their answers. */

import { createHash, randomBytes } from 'node:crypto';

import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT, type JWTPayload } from 'jose';

import { env } from '@/config/env';
import type { Trip } from '@/lib/auth/social/seal';
import type { SocialProfile, SocialProvider, SocialTarget } from '@/lib/auth/social/types';

const APPLE = 'https://appleid.apple.com';
const TIMEOUT_MS = 10_000;

const appleKeys = createRemoteJWKSet(new URL(`${APPLE}/auth/keys`));
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export function siteOrigin(): string {
  return env.appUrl ? new URL(env.appUrl).origin : 'http://localhost:3000';
}

export function providerReady(provider: SocialProvider): boolean {
  if (!env.supabaseServiceRoleKey) return false;
  return Boolean(provider === 'apple' ? env.appleSignIn : env.googleSignIn);
}

export function readyProviders(): SocialProvider[] {
  return (['apple', 'google'] as const).filter(providerReady);
}

function callbackUrl(provider: SocialProvider): string {
  return `${siteOrigin()}/auth/oauth/${provider}/callback`;
}

const secret = () => randomBytes(32).toString('base64url');
export const challengeOf = (verifier: string) =>
  createHash('sha256').update(verifier).digest('base64url');

export function newTrip(provider: SocialProvider, target: SocialTarget): Trip {
  return { ...target, provider, state: secret(), nonce: secret(), verifier: secret() };
}

/** Only the e-mail is asked for: no name, no contacts, no profile. */
export function providerUrl(trip: Trip): string {
  const common = {
    response_type: 'code',
    redirect_uri: callbackUrl(trip.provider),
    state: trip.state,
    nonce: trip.nonce,
  };
  if (trip.provider === 'apple') {
    return `${APPLE}/auth/authorize?${new URLSearchParams({
      ...common,
      client_id: env.appleSignIn!.clientId,
      scope: 'email',
      response_mode: 'form_post',
    })}`;
  }
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    ...common,
    client_id: env.googleSignIn!.clientId,
    scope: 'openid email',
    code_challenge: challengeOf(trip.verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  })}`;
}

async function appleSecret(): Promise<string> {
  const apple = env.appleSignIn!;
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: apple.keyId })
    .setIssuer(apple.teamId)
    .setSubject(apple.clientId)
    .setAudience(APPLE)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(await importPKCS8(apple.key, 'ES256'));
}

async function postForm(url: string, fields: Record<string, string>): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** Google vouches for its own mailboxes only. Another address may have a new owner by now. */
function googleRunsMailbox(claims: JWTPayload, email: string): boolean {
  return email.endsWith('@gmail.com') || (typeof claims.hd === 'string' && claims.hd !== '');
}

/** The profile behind the code, or null when anything does not match. */
export async function readProfile(trip: Trip, code: string): Promise<SocialProfile | null> {
  const isApple = trip.provider === 'apple';
  const clientId = isApple ? env.appleSignIn!.clientId : env.googleSignIn!.clientId;
  try {
    const response = await postForm(
      isApple ? `${APPLE}/auth/token` : 'https://oauth2.googleapis.com/token',
      {
        grant_type: 'authorization_code',
        code,
        client_id: clientId,
        client_secret: isApple ? await appleSecret() : env.googleSignIn!.clientSecret,
        redirect_uri: callbackUrl(trip.provider),
        ...(isApple ? {} : { code_verifier: trip.verifier }),
      },
    );
    if (!response.ok) {
      console.error('social sign-in: code refused', {
        provider: trip.provider,
        status: response.status,
      });
      return null;
    }
    const answer = (await response.json()) as { id_token?: string; refresh_token?: string };
    if (!answer.id_token) return null;
    const { payload } = await jwtVerify(answer.id_token, isApple ? appleKeys : googleKeys, {
      issuer: isApple ? APPLE : ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'exp'],
    });
    if (payload.nonce !== trip.nonce || !payload.sub) return null;
    const verified = payload.email_verified === true || payload.email_verified === 'true';
    const email =
      verified && typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : null;
    return {
      provider: trip.provider,
      subject: payload.sub,
      email,
      emailTrusted: email !== null && (isApple || googleRunsMailbox(payload, email)),
      refreshToken: isApple ? (answer.refresh_token ?? null) : null,
    };
  } catch (error) {
    // The name only: a message could carry player data.
    console.error('social sign-in: failed', {
      provider: trip.provider,
      error: error instanceof Error ? error.name : 'unknown',
    });
    return null;
  }
}

/** Apple asks for this when an account is deleted. A failure is reported, it stops nothing. */
export async function revokeApple(refreshToken: string): Promise<boolean> {
  if (!env.appleSignIn) return false;
  try {
    const response = await postForm(`${APPLE}/auth/revoke`, {
      client_id: env.appleSignIn.clientId,
      client_secret: await appleSecret(),
      token: refreshToken,
      token_type_hint: 'refresh_token',
    });
    if (!response.ok) console.error('apple revoke refused', { status: response.status });
    return response.ok;
  } catch {
    console.error('apple revoke failed');
    return false;
  }
}
