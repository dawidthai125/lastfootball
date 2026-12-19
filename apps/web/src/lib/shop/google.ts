import { createRemoteJWKSet, errors, importPKCS8, jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';

import { env } from '@/config/env';
import { accountIdOf, type StoreAnswer } from '@/lib/shop/types';

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const TIMEOUT_MS = 10_000;

/** Fields of `ProductPurchaseV2` that decide. */
const Purchase = z.object({
  productLineItem: z
    .array(
      z.object({
        productId: z.string(),
        productOfferDetails: z
          .object({ refundableQuantity: z.number().int().optional() })
          .optional(),
      }),
    )
    .length(1),
  purchaseStateContext: z.object({ purchaseState: z.string() }),
  testPurchaseContext: z.unknown().optional(),
  obfuscatedExternalAccountId: z.string().optional(),
  purchaseCompletionTime: z.string().optional(),
  acknowledgementState: z.string().optional(),
});

let saved: { token: string; until: number } | null = null;

async function accessToken(): Promise<string | null> {
  const settings = env.googleStore;
  if (!settings) return null;
  if (saved && saved.until > Date.now()) return saved.token;
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(settings.clientEmail)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(await importPKCS8(settings.privateKey, 'RS256'));
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) return null;
  // Renewed a minute early.
  saved = {
    token: body.access_token,
    until: Date.now() + ((body.expires_in ?? 3600) - 60) * 1000,
  };
  return saved.token;
}

export function forgetGoogleToken(): void {
  saved = null;
}

async function play(path: string, method: 'GET' | 'POST'): Promise<Response | null> {
  try {
    const token = await accessToken();
    if (!token || !env.googleStore) return null;
    return await fetch(`${API}/${encodeURIComponent(env.googleStore.packageName)}/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch (error) {
    console.error('google play failed', { error: error instanceof Error ? error.name : 'unknown' });
    return null;
  }
}

export async function readGooglePurchase(
  purchaseToken: string,
): Promise<{ purchase: StoreAnswer; acknowledged: boolean }> {
  const response = await play(
    `purchases/productsv2/tokens/${encodeURIComponent(purchaseToken)}`,
    'GET',
  );
  if (!response) return { purchase: 'unavailable', acknowledged: false };
  // Google answers these when the token is not a purchase of this app.
  if ([400, 404, 410].includes(response.status)) {
    return { purchase: 'invalid', acknowledged: false };
  }
  if (!response.ok) return { purchase: 'unavailable', acknowledged: false };
  const parsed = Purchase.safeParse(await response.json().catch(() => null));
  if (!parsed.success) return { purchase: 'unavailable', acknowledged: false };

  const { data } = parsed;
  const item = data.productLineItem[0]!;
  const state = data.purchaseStateContext.purchaseState;
  const refunded = state === 'CANCELLED' || item.productOfferDetails?.refundableQuantity === 0;
  if (!refunded && state !== 'PURCHASED' && state !== 'PENDING') {
    return { purchase: 'unavailable', acknowledged: false };
  }
  return {
    purchase: {
      store: 'google',
      key: purchaseToken,
      productId: item.productId,
      environment: data.testPurchaseContext ? 'sandbox' : 'production',
      accountId: accountIdOf(data.obfuscatedExternalAccountId),
      purchasedAt: data.purchaseCompletionTime ?? new Date().toISOString(),
      status: refunded ? 'refunded' : state === 'PENDING' ? 'pending' : 'active',
    },
    acknowledged: data.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
  };
}

/** Google gives the money back after three days without this. */
export async function acknowledgeGoogle(
  productId: string,
  purchaseToken: string,
): Promise<boolean> {
  const response = await play(
    `purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`,
    'POST',
  );
  return response?.ok === true;
}

const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

/** Only our own Pub/Sub subscription may report a purchase. */
export async function isGooglePush(token: string): Promise<boolean | 'unavailable'> {
  const settings = env.googleStore;
  if (!settings) return false;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: settings.pushAudience,
      algorithms: ['RS256'],
    });
    return payload.email === settings.pushEmail && payload.email_verified === true;
  } catch (error) {
    const refused =
      error instanceof errors.JOSEError &&
      !(error instanceof errors.JWKSTimeout) &&
      error.code !== 'ERR_JOSE_GENERIC';
    return refused ? false : 'unavailable';
  }
}

const Message = z.object({ message: z.object({ data: z.string().max(40_000) }) });
const Note = z.object({
  packageName: z.string(),
  oneTimeProductNotification: z.object({ purchaseToken: z.string().min(1) }).optional(),
  voidedPurchaseNotification: z.object({ purchaseToken: z.string().min(1) }).optional(),
});

/** The purchase a Google message is about, or null when it is about something else. */
export function googlePurchaseToken(body: unknown): string | null {
  const message = Message.safeParse(body);
  if (!message.success) return null;
  try {
    const text = Buffer.from(message.data.message.data, 'base64').toString('utf8');
    const note = Note.safeParse(JSON.parse(text));
    if (!note.success || note.data.packageName !== env.googleStore?.packageName) return null;
    const { voidedPurchaseNotification, oneTimeProductNotification } = note.data;
    return (voidedPurchaseNotification ?? oneTimeProductNotification)?.purchaseToken ?? null;
  } catch {
    return null;
  }
}
