/** Server only. Small encrypted notes kept in the player's browser between two requests. */

import { createHash } from 'node:crypto';

import { EncryptJWT, jwtDecrypt } from 'jose';
import { cookies } from 'next/headers';

import { env } from '@/config/env';
import type { SocialProfile, SocialProvider, SocialTarget } from '@/lib/auth/social/types';

/** The trip to the provider and back. */
export type Trip = SocialTarget & {
  readonly provider: SocialProvider;
  readonly state: string;
  readonly nonce: string;
  readonly verifier: string;
};

/** The provider answered, the player still has to accept the terms or give the password. */
export type Pending = SocialTarget & {
  readonly profile: SocialProfile;
  readonly existing: { readonly userId: string; readonly email: string } | null;
};

const SEALS = {
  trip: { cookie: 'lf_oauth', minutes: 10 },
  pending: { cookie: 'lf_oauth_end', minutes: 20 },
} as const;

type Notes = { trip: Trip; pending: Pending };
type Kind = keyof Notes;

const PATH = '/auth/oauth';

function key(): Uint8Array {
  if (!env.supabaseServiceRoleKey) throw new Error('No key for the sign-in notes.');
  return createHash('sha256').update(`lf-oauth:${env.supabaseServiceRoleKey}`).digest();
}

export async function seal<K extends Kind>(kind: K, note: Notes[K]): Promise<string> {
  return new EncryptJWT({ note })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setAudience(kind)
    .setExpirationTime(`${SEALS[kind].minutes}m`)
    .encrypt(key());
}

export async function unseal<K extends Kind>(
  kind: K,
  value: string | undefined,
): Promise<Notes[K] | null> {
  if (!value) return null;
  try {
    const { payload } = await jwtDecrypt(value, key(), { audience: kind });
    return payload.note as Notes[K];
  } catch {
    return null;
  }
}

/** Apple answers with a POST from its own page, and only a `None` cookie comes along with it. */
export async function keepNote<K extends Kind>(kind: K, note: Notes[K]): Promise<void> {
  const crossSite = kind === 'trip' && (note as Trip).provider === 'apple';
  (await cookies()).set(SEALS[kind].cookie, await seal(kind, note), {
    path: PATH,
    httpOnly: true,
    secure: crossSite || env.isProduction,
    sameSite: crossSite ? 'none' : 'lax',
    maxAge: SEALS[kind].minutes * 60,
  });
}

export async function readNote<K extends Kind>(kind: K): Promise<Notes[K] | null> {
  return unseal(kind, (await cookies()).get(SEALS[kind].cookie)?.value);
}

export async function dropNote(kind: Kind): Promise<void> {
  (await cookies()).set(SEALS[kind].cookie, '', { path: PATH, maxAge: 0 });
}
