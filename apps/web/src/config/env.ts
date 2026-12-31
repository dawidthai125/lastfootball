import { z } from 'zod';

/** Treat empty env strings as unset (common in `.env.local` templates). */
function emptyToUndefined(value: unknown): unknown {
  if (value === '' || value === undefined || value === null) return undefined;
  return value;
}

/**
 * Environment contract (SSOT for runtime config shape).
 * Public keys may be omitted locally — Supabase features stay disabled.
 * Service role must never be exposed to the browser.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).optional(),
    NEXT_PUBLIC_APP_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    NEXT_PUBLIC_SUPABASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    SUPABASE_SERVICE_ROLE_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    CRON_SECRET: z.preprocess(emptyToUndefined, z.string().min(16).optional()),
    RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    NOTIFY_FROM: z.preprocess(emptyToUndefined, z.string().min(3).optional()),
    CONTACT_FORWARD_TO: z.preprocess(emptyToUndefined, z.string().min(3).optional()),
    APPLE_IAP_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    APPLE_IAP_KEY_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    APPLE_IAP_ISSUER_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    APPLE_BUNDLE_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    APPLE_APP_ID: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
    GOOGLE_PLAY_PACKAGE: z.preprocess(emptyToUndefined, z.string().optional()),
    GOOGLE_PLAY_CLIENT_EMAIL: z.preprocess(emptyToUndefined, z.string().optional()),
    GOOGLE_PLAY_PRIVATE_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    GOOGLE_PLAY_PUSH_AUDIENCE: z.preprocess(emptyToUndefined, z.string().optional()),
    GOOGLE_PLAY_PUSH_EMAIL: z.preprocess(emptyToUndefined, z.string().optional()),
    SHOP_OPEN_FOR: z.preprocess(emptyToUndefined, z.string().optional()),
    APPLE_SIGNIN_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    APPLE_SIGNIN_TEAM_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    APPLE_SIGNIN_KEY_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    APPLE_SIGNIN_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    GOOGLE_SIGNIN_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    GOOGLE_SIGNIN_CLIENT_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  })
  .superRefine((data, ctx) => {
    const hasUrl = Boolean(data.NEXT_PUBLIC_SUPABASE_URL);
    const hasAnon = Boolean(data.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    if (hasUrl !== hasAnon) {
      ctx.addIssue({
        code: 'custom',
        message:
          'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must both be set or both omitted',
      });
    }
  });

const parsed = envSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  CRON_SECRET: process.env.CRON_SECRET,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  NOTIFY_FROM: process.env.NOTIFY_FROM,
  CONTACT_FORWARD_TO: process.env.CONTACT_FORWARD_TO,
  APPLE_IAP_KEY: process.env.APPLE_IAP_KEY,
  APPLE_IAP_KEY_ID: process.env.APPLE_IAP_KEY_ID,
  APPLE_IAP_ISSUER_ID: process.env.APPLE_IAP_ISSUER_ID,
  APPLE_BUNDLE_ID: process.env.APPLE_BUNDLE_ID,
  APPLE_APP_ID: process.env.APPLE_APP_ID,
  GOOGLE_PLAY_PACKAGE: process.env.GOOGLE_PLAY_PACKAGE,
  GOOGLE_PLAY_CLIENT_EMAIL: process.env.GOOGLE_PLAY_CLIENT_EMAIL,
  GOOGLE_PLAY_PRIVATE_KEY: process.env.GOOGLE_PLAY_PRIVATE_KEY,
  GOOGLE_PLAY_PUSH_AUDIENCE: process.env.GOOGLE_PLAY_PUSH_AUDIENCE,
  GOOGLE_PLAY_PUSH_EMAIL: process.env.GOOGLE_PLAY_PUSH_EMAIL,
  SHOP_OPEN_FOR: process.env.SHOP_OPEN_FOR,
  APPLE_SIGNIN_CLIENT_ID: process.env.APPLE_SIGNIN_CLIENT_ID,
  APPLE_SIGNIN_TEAM_ID: process.env.APPLE_SIGNIN_TEAM_ID,
  APPLE_SIGNIN_KEY_ID: process.env.APPLE_SIGNIN_KEY_ID,
  APPLE_SIGNIN_KEY: process.env.APPLE_SIGNIN_KEY,
  GOOGLE_SIGNIN_CLIENT_ID: process.env.GOOGLE_SIGNIN_CLIENT_ID,
  GOOGLE_SIGNIN_CLIENT_SECRET: process.env.GOOGLE_SIGNIN_CLIENT_SECRET,
});

if (!parsed.success) {
  throw new Error(`Invalid environment: ${parsed.error.message}`);
}

const data = parsed.data;

/** Keys are stored in one line, with `\\n` instead of line breaks. */
const pem = (value: string) => value.replaceAll('\\n', '\n');

/** Each store is on only when all its keys are set. Without them purchases answer "off". */
const appleStore =
  data.APPLE_IAP_KEY &&
  data.APPLE_IAP_KEY_ID &&
  data.APPLE_IAP_ISSUER_ID &&
  data.APPLE_BUNDLE_ID &&
  data.APPLE_APP_ID
    ? {
        key: pem(data.APPLE_IAP_KEY),
        keyId: data.APPLE_IAP_KEY_ID,
        issuerId: data.APPLE_IAP_ISSUER_ID,
        bundleId: data.APPLE_BUNDLE_ID,
        appId: data.APPLE_APP_ID,
      }
    : null;

const googleStore =
  data.GOOGLE_PLAY_PACKAGE &&
  data.GOOGLE_PLAY_CLIENT_EMAIL &&
  data.GOOGLE_PLAY_PRIVATE_KEY &&
  data.GOOGLE_PLAY_PUSH_AUDIENCE &&
  data.GOOGLE_PLAY_PUSH_EMAIL
    ? {
        packageName: data.GOOGLE_PLAY_PACKAGE,
        clientEmail: data.GOOGLE_PLAY_CLIENT_EMAIL,
        privateKey: pem(data.GOOGLE_PLAY_PRIVATE_KEY),
        pushAudience: data.GOOGLE_PLAY_PUSH_AUDIENCE,
        pushEmail: data.GOOGLE_PLAY_PUSH_EMAIL,
      }
    : null;

/** Each button shows only when all its keys are set. */
const appleSignIn =
  data.APPLE_SIGNIN_CLIENT_ID &&
  data.APPLE_SIGNIN_TEAM_ID &&
  data.APPLE_SIGNIN_KEY_ID &&
  data.APPLE_SIGNIN_KEY
    ? {
        clientId: data.APPLE_SIGNIN_CLIENT_ID,
        teamId: data.APPLE_SIGNIN_TEAM_ID,
        keyId: data.APPLE_SIGNIN_KEY_ID,
        key: pem(data.APPLE_SIGNIN_KEY),
      }
    : null;

const googleSignIn =
  data.GOOGLE_SIGNIN_CLIENT_ID && data.GOOGLE_SIGNIN_CLIENT_SECRET
    ? { clientId: data.GOOGLE_SIGNIN_CLIENT_ID, clientSecret: data.GOOGLE_SIGNIN_CLIENT_SECRET }
    : null;

export const env = {
  nodeEnv: data.NODE_ENV ?? 'development',
  appUrl: data.NEXT_PUBLIC_APP_URL ?? null,
  supabaseUrl: data.NEXT_PUBLIC_SUPABASE_URL ?? null,
  supabaseAnonKey: data.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? null,
  /** Server-only — never import this module into Client Components for this field. */
  supabaseServiceRoleKey: data.SUPABASE_SERVICE_ROLE_KEY ?? null,
  cronSecret: data.CRON_SECRET ?? null,
  /** Server-only. Both or neither: without them the e-mail channel stays off. */
  resendApiKey: data.RESEND_API_KEY ?? null,
  notifyFrom: data.NOTIFY_FROM ?? null,
  /** Server-only. Where letters to the contact address go. Never in the repository. */
  contactForwardTo: data.CONTACT_FORWARD_TO ?? null,
  /** Server-only. */
  appleStore,
  /** Server-only. */
  googleStore,
  /** Server-only. */
  appleSignIn,
  /** Server-only. */
  googleSignIn,
  /** Server-only. Who may buy: account ids after commas, or `all`. Nobody when not set. */
  shopOpenFor: (data.SHOP_OPEN_FOR ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean),
  isSupabaseConfigured: Boolean(
    data.NEXT_PUBLIC_SUPABASE_URL && data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  ),
  isProduction: data.NODE_ENV === 'production',
};

export type AppEnv = typeof env;
