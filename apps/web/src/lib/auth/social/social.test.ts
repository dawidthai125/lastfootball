import { generateKeyPairSync } from 'node:crypto';

import { SignJWT, type JWTPayload } from 'jose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { emailHash } from '@/lib/auth/email-proof';

/** The real routes and checks, over fake Apple, Google, database and cookies. */

type Row = Record<string, unknown>;

const world = vi.hoisted(() => ({
  publicKey: null as unknown,
  jar: new Map<string, { value: string; options: Record<string, unknown> }>(),
  accounts: [] as { id: string; email: string; proof: string | null }[],
  identities: [] as Record<string, unknown>[],
  handoffs: [] as Record<string, unknown>[],
  opened: [] as string[],
  letters: [] as string[],
}));

const appleKey = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  .privateKey.export({ type: 'pkcs8', format: 'pem' })
  .toString();
const signer = generateKeyPairSync('rsa', { modulusLength: 2048 });
world.publicKey = signer.publicKey;

vi.mock('jose', async (original) => ({
  ...(await original<typeof import('jose')>()),
  createRemoteJWKSet: () => async () => world.publicKey,
}));
vi.mock('@/config/env', () => ({
  env: {
    appUrl: 'https://site.test',
    isProduction: true,
    supabaseServiceRoleKey: 'service-key',
    get appleSignIn() {
      return { clientId: 'apple-client', teamId: 'TEAM', keyId: 'KEY', key: appleKey };
    },
    googleSignIn: { clientId: 'google-client', clientSecret: 'google-secret' },
  },
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => world.jar.get(name),
    set: (name: string, value: string, options: Record<string, unknown>) => {
      if (options.maxAge === 0) world.jar.delete(name);
      else world.jar.set(name, { value, options });
    },
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock('@/lib/auth/session', () => ({
  getPostAuthPath: async () => '/hub',
  sanitizeNextPath: (next: string | null, fallback: string) => next ?? fallback,
}));
vi.mock('@/lib/auth/signup-throttle', () => ({ takeSignupSlot: async () => null }));
vi.mock('@/lib/auth/login-throttle', () => ({
  takeLoginSlot: async () => ({ wait: null }),
  settleLoginSlot: async () => undefined,
  loginWaitMessage: () => 'Poczekaj.',
}));
vi.mock('@/lib/auth/email-confirm', () => ({
  grantEmailConfirmBonus: async () => undefined,
  issueConfirmLink: async (_id: string, email: string) => {
    world.letters.push(email);
  },
}));
vi.mock('@/lib/supabase/auth-client', () => ({
  createAuthClient: () => ({
    auth: {
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        const user = world.accounts.find((account) => account.email === email);
        return password === 'dobre-haslo' && user
          ? { data: { user }, error: null }
          : { data: { user: null }, error: { message: 'Invalid login credentials' } };
      },
      signOut: async () => undefined,
    },
  }),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      verifyOtp: async ({ token_hash }: { token_hash: string }) => {
        world.opened.push(token_hash);
        return { data: { session: { user: { id: token_hash } } } };
      },
    },
  }),
}));
vi.mock('@/lib/supabase/admin', () => {
  const table = (name: string) => {
    const rows = () => (name === 'manager_identities' ? world.identities : world.handoffs);
    const tests: ((row: Row) => boolean)[] = [];
    let change: ((row: Row) => void) | 'delete' | null = null;
    const settle = () => {
      const hits = rows().filter((row) => tests.every((test) => test(row)));
      if (change === 'delete') hits.forEach((row) => rows().splice(rows().indexOf(row), 1));
      else if (change) hits.forEach(change);
      return { data: hits, error: null };
    };
    const query = {
      insert: async (row: Row) => {
        const taken =
          name === 'manager_identities' &&
          rows().some(
            (other) =>
              other.provider === row.provider &&
              (other.subject === row.subject || other.user_id === row.user_id),
          );
        if (taken) return { error: { code: '23505' } };
        rows().push({ ...row });
        return { error: null };
      },
      upsert: async () => ({ error: null }),
      update: (patch: Row) => {
        if (name === 'manager_email_status') {
          change = null;
          return {
            eq: (_column: string, id: string) => {
              if (patch.confirmed_email_hash) {
                world.accounts.find((account) => account.id === id)!.proof =
                  patch.confirmed_email_hash as string;
              }
              return { is: async () => undefined };
            },
          };
        }
        change = (row) => Object.assign(row, patch);
        return query;
      },
      delete: () => {
        change = 'delete';
        return query;
      },
      select: () => query,
      eq: (column: string, value: unknown) => {
        tests.push((row) => row[column] === value);
        return query;
      },
      gt: (column: string, value: string) => {
        tests.push((row) => String(row[column]) > value);
        return query;
      },
      then: (done: (value: unknown) => unknown) => Promise.resolve(settle()).then(done),
    };
    return query;
  };
  const client = {
    from: table,
    rpc: async (_name: string, input: Record<string, string>) => {
      const known = world.identities.find(
        (row) => row.provider === input.p_provider && row.subject === input.p_subject,
      );
      const account = world.accounts.find((one) =>
        known ? one.id === known.user_id : one.email === input.p_email,
      );
      return {
        data: account
          ? [{ user_id: account.id, linked: !!known, email: account.email, proof: account.proof }]
          : [],
        error: null,
      };
    },
    auth: {
      admin: {
        createUser: async ({ email }: { email: string }) => {
          const user = { id: `new-${email}`, email, proof: null };
          world.accounts.push(user);
          return { data: { user }, error: null };
        },
        getUserById: async (id: string) => ({
          data: { user: world.accounts.find((account) => account.id === id) ?? null },
        }),
        generateLink: async ({ email }: { email: string }) => {
          const user = world.accounts.find((account) => account.email === email)!;
          return { data: { user, properties: { hashed_token: user.id } }, error: null };
        },
      },
    },
  };
  return { createAdminClient: () => client, tryAdminClient: () => client };
});

import {
  GET as googleBack,
  POST as appleBack,
} from '@/app/(auth)/auth/oauth/[provider]/callback/route';
import { GET as start } from '@/app/(auth)/auth/oauth/[provider]/start/route';
import { spendHandoff } from '@/lib/auth/social/accounts';
import { finishSocialSignup, linkWithPassword } from '@/lib/auth/social/actions';
import { challengeOf } from '@/lib/auth/social/providers';
import { unseal } from '@/lib/auth/social/seal';

const VERIFIER = 'v'.repeat(43);
const CHALLENGE = challengeOf(VERIFIER);
const none = { error: null, appUrl: null };

type Said = JWTPayload & { audience?: string; issuer?: string };

/** One whole trip: our start, the provider's page, our callback. */
async function trip(provider: 'apple' | 'google', said: Said, query = '', badState = false) {
  const params = { params: Promise.resolve({ provider }) };
  const out = new URL(
    (await start(new Request(`https://site.test/start${query}`), params)).headers.get('location')!,
  );
  const { audience, issuer, ...claims } = said;
  const idToken = await new SignJWT({
    nonce: out.searchParams.get('nonce'),
    email_verified: true,
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(
      issuer ??
        (provider === 'apple' ? 'https://appleid.apple.com' : 'https://accounts.google.com'),
    )
    .setAudience(audience ?? `${provider}-client`)
    .setExpirationTime('5m')
    .sign(signer.privateKey);
  vi.stubGlobal('fetch', async () => Response.json({ id_token: idToken, refresh_token: 'fresh' }));
  const answer = {
    code: 'provider-code',
    state: badState ? 'other' : out.searchParams.get('state')!,
  };
  const back =
    provider === 'apple'
      ? await appleBack(
          new Request('https://site.test/callback', {
            method: 'POST',
            body: new URLSearchParams(answer),
          }),
          params,
        )
      : await googleBack(
          new Request(`https://site.test/callback?${new URLSearchParams(answer)}`),
          params,
        );
  return back.headers.get('location')!;
}

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  Object.entries(fields).forEach(([key, value]) => data.set(key, value));
  return data;
};
const agreed = () => form({ age: 'on', terms: 'on' });

beforeEach(() => {
  world.jar.clear();
  world.accounts = [];
  world.identities = [];
  world.handoffs = [];
  world.opened = [];
  world.letters = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('the answer of the provider', () => {
  beforeEach(() => {
    world.accounts = [{ id: 'anna', email: 'anna@gmail.com', proof: null }];
    world.identities = [{ provider: 'google', subject: 'g-1', user_id: 'anna' }];
  });

  it('opens the linked account, whatever e-mail it has', async () => {
    expect(await trip('google', { sub: 'g-1', email: 'inny@gmail.com' })).toBe(
      'https://site.test/hub',
    );
    expect(world.opened).toEqual(['anna']);
  });

  it.each([
    ['another nonce', { nonce: 'other' }],
    ['another app', { audience: 'other-client' }],
    ['another issuer', { issuer: 'https://evil.test' }],
  ])('is refused with %s', async (_name, said) => {
    expect(await trip('google', { sub: 'g-1', email: 'anna@gmail.com', ...said })).toBe(
      'https://site.test/login?error=nieudane',
    );
    expect(world.opened).toEqual([]);
  });

  it('is refused with another state, and a trip works once', async () => {
    const said = { sub: 'g-1', email: 'anna@gmail.com' };
    expect(await trip('google', said, '', true)).toContain('error=nieudane');
    expect(world.jar.has('lf_oauth')).toBe(false);
    expect(world.opened).toEqual([]);
  });
});

describe('the same e-mail', () => {
  it('joins only when both sides proved it', async () => {
    world.accounts = [{ id: 'anna', email: 'anna@gmail.com', proof: emailHash('anna@gmail.com') }];
    expect(await trip('google', { sub: 'g-1', email: 'anna@gmail.com' })).toBe(
      'https://site.test/hub',
    );
    expect(world.identities).toMatchObject([{ subject: 'g-1', user_id: 'anna' }]);
  });

  it.each([
    ['the game account never proved it', 'anna@gmail.com', null],
    ['Google does not run the mailbox', 'anna@wp.pl', emailHash('anna@wp.pl')],
  ])('asks for the password when %s', async (_name, email, proof) => {
    world.accounts = [{ id: 'anna', email, proof }];
    expect(await trip('google', { sub: 'g-1', email })).toBe(
      'https://site.test/auth/oauth/dokoncz',
    );
    expect(world.opened).toEqual([]);
    expect(world.identities).toEqual([]);

    expect((await linkWithPassword(none, form({ password: 'zle' }))).error).toBeTruthy();
    expect(world.identities).toEqual([]);
    await expect(linkWithPassword(none, form({ password: 'dobre-haslo' }))).rejects.toThrow(
      'redirect:/hub',
    );
    expect(world.identities).toMatchObject([{ subject: 'g-1', user_id: 'anna' }]);
  });

  it('does not count an address the provider did not check', async () => {
    world.accounts = [{ id: 'anna', email: 'anna@gmail.com', proof: emailHash('anna@gmail.com') }];
    expect(
      await trip('google', { sub: 'g-1', email: 'anna@gmail.com', email_verified: false }),
    ).toBe('https://site.test/login?error=bez-emaila');
  });

  it('refuses a second Google account for one game account', async () => {
    world.accounts = [{ id: 'anna', email: 'anna@gmail.com', proof: emailHash('anna@gmail.com') }];
    world.identities = [{ provider: 'google', subject: 'g-0', user_id: 'anna' }];
    expect(await trip('google', { sub: 'g-1', email: 'anna@gmail.com' })).toBe(
      'https://site.test/login?error=inne-konto',
    );
  });
});

describe('a new player', () => {
  it('gets the account only after the age and the terms', async () => {
    expect(await trip('apple', { sub: 'a-1', email: 'x@privaterelay.appleid.com' })).toBe(
      'https://site.test/auth/oauth/dokoncz',
    );
    expect(world.accounts).toEqual([]);
    expect((await finishSocialSignup(none, form({ age: 'on' }))).error).toContain('Regulamin');
    expect(world.accounts).toEqual([]);
    await expect(finishSocialSignup(none, agreed())).rejects.toThrow('redirect:/hub');
    expect(world.accounts).toHaveLength(1);
    expect(world.identities).toMatchObject([{ provider: 'apple', refresh_token: 'fresh' }]);
    expect(world.letters).toEqual([]);
  });

  it('confirms the address by our letter when Google does not run the mailbox', async () => {
    await trip('google', { sub: 'g-1', email: 'nowy@wp.pl' });
    await expect(finishSocialSignup(none, agreed())).rejects.toThrow('redirect:/hub');
    expect(world.letters).toEqual(['nowy@wp.pl']);
  });

  it('goes back to the app with a code, also when the form is sent twice', async () => {
    await trip('google', { sub: 'g-1', email: 'nowy@gmail.com' }, `?challenge=${CHALLENGE}`);
    const first = await finishSocialSignup(none, agreed());
    const second = await finishSocialSignup(none, agreed());
    expect(first.appUrl).toMatch(/^lastfootball:\/\/auth\?code=/);
    expect(second.appUrl).toMatch(/^lastfootball:\/\/auth\?code=/);
    expect(world.accounts).toHaveLength(1);
    expect(world.opened).toEqual([]);
  });
});

describe('the code for the app', () => {
  beforeEach(() => {
    world.accounts = [{ id: 'anna', email: 'anna@gmail.com', proof: null }];
    world.identities = [{ provider: 'google', subject: 'g-1', user_id: 'anna' }];
  });
  const code = async (query: string) =>
    new URL(await trip('google', { sub: 'g-1' }, query)).searchParams.get('code')!;

  it('works once, and only for the app that asked', async () => {
    const good = await code(`?challenge=${CHALLENGE}`);
    expect(await spendHandoff(good, 'delete', VERIFIER)).toBeNull();
    expect(await spendHandoff(good, 'login', VERIFIER)).toBe('anna');
    expect(await spendHandoff(good, 'login', VERIFIER)).toBeNull();

    const stolen = await code(`?challenge=${CHALLENGE}`);
    expect(await spendHandoff(stolen, 'login', 'x'.repeat(43))).toBeNull();
    const bare = await code(`?challenge=${CHALLENGE}`);
    expect(await spendHandoff(bare, 'login', null)).toBeNull();
  });

  it('never falls back to a session on the site after a broken challenge', async () => {
    const answer = await start(new Request('https://site.test/start?challenge=short'), {
      params: Promise.resolve({ provider: 'google' }),
    });
    expect(answer.headers.get('location')).toBe('https://site.test/login?error=nieudane');
    expect(world.jar.size).toBe(0);
  });
});

describe('the confirmation before a deletion', () => {
  it('opens no session and gives a code for the linked account only', async () => {
    world.accounts = [{ id: 'anna', email: 'anna@gmail.com', proof: emailHash('anna@gmail.com') }];
    expect(await trip('google', { sub: 'g-1', email: 'anna@gmail.com' }, '?po=usuniecie')).toBe(
      'https://site.test/settings?error=niepolaczone#usuniecie-konta',
    );
    world.identities = [{ provider: 'google', subject: 'g-1', user_id: 'anna' }];
    expect(await trip('google', { sub: 'g-1' }, '?po=usuniecie&next=/welcome')).toBe(
      'https://site.test/welcome#usuniecie-konta',
    );
    expect(world.opened).toEqual([]);
    const cookie = world.jar.get('lf_delete')!;
    expect(cookie.options).toMatchObject({ httpOnly: true, secure: true });
    expect(await spendHandoff(cookie.value, 'login', null)).toBeNull();
    expect(await spendHandoff(cookie.value, 'delete', null)).toBe('anna');
  });
});

describe('the notes in the browser', () => {
  it('are encrypted, bound to their kind, and Apple gets a cross-site one', async () => {
    await start(new Request('https://site.test/start'), {
      params: Promise.resolve({ provider: 'apple' }),
    });
    const { value, options } = world.jar.get('lf_oauth')!;
    expect(options).toMatchObject({ httpOnly: true, secure: true, sameSite: 'none' });
    expect((await unseal('trip', value))?.provider).toBe('apple');
    expect(await unseal('pending', value)).toBeNull();
    expect(await unseal('trip', `${value.slice(0, -3)}abc`)).toBeNull();
  });
});
