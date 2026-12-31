import { AuthError } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Call = { name: string; args: Record<string, unknown> };

const state = vi.hoisted(() => ({
  calls: [] as { name: string; args: Record<string, unknown> }[],
  answer: { data: null, error: null } as { data: unknown; error: { code: string } | null },
  throws: false,
  authError: null as unknown,
  signIns: 0,
}));

vi.mock('@/config/env', () => ({ env: { isSupabaseConfigured: true } }));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));
vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({ 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '1.1.1.1, 203.0.113.5' }),
}));
vi.mock('@/lib/auth/session', () => ({
  getPostAuthPath: async () => '/hub',
  sanitizeNextPath: () => '/hub',
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      signInWithPassword: async () => {
        state.signIns += 1;
        return { data: { user: state.authError ? null : { id: 'u1' } }, error: state.authError };
      },
    },
  }),
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => null,
  tryAdminClient: () => ({
    rpc: (name: string, args: Call['args']) => ({
      abortSignal: async () => {
        state.calls.push({ name, args });
        if (state.throws) throw new Error('down');
        return state.answer;
      },
    }),
  }),
}));

import { apiLimiter, API_LIMITS } from '@/lib/api/rate-limit';
import { signInWithPassword } from '@/lib/auth/actions';
import { settleLoginSlot, takeLoginSlot } from '@/lib/auth/login-throttle';

const wrong = new AuthError('Invalid login credentials', 400, 'invalid_credentials');

async function signIn(email = 'anna@example.com') {
  const form = new FormData();
  form.set('email', email);
  form.set('password', 'haslo');
  return signInWithPassword({ error: null, info: null }, form);
}

beforeEach(() => {
  state.calls = [];
  state.answer = { data: { id: 'slot-1' }, error: null };
  state.throws = false;
  state.authError = null;
  state.signIns = 0;
  apiLimiter.clear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('sign-in count', () => {
  it('sends hashes only, one per account however the address is typed', async () => {
    await takeLoginSlot('Iga@Example.com', '203.0.113.5');
    await takeLoginSlot(' \u0130ga@example.com ', '203.0.113.5');
    await takeLoginSlot('ola@example.com', '203.0.113.6');
    const [first, second, third] = state.calls.map((call) => call.args);
    expect(second!.p_account).toBe(first!.p_account);
    expect(second!.p_ip).toBe(first!.p_ip);
    expect(third!.p_account).not.toBe(first!.p_account);
    expect(third!.p_ip).not.toBe(first!.p_ip);
    expect(JSON.stringify(state.calls)).not.toMatch(/example|203\.0/i);
  });

  it('does not put clients without an address in one bucket', async () => {
    await takeLoginSlot('a@example.com', 'unknown');
    await takeLoginSlot('a@example.com', 'unknown');
    expect(state.calls[0]!.args.p_ip).not.toBe(state.calls[1]!.args.p_ip);
  });

  it.each([
    ['an error', () => (state.answer = { data: null, error: { code: '57014' } })],
    ['no answer', () => (state.throws = true)],
    ['a strange answer', () => (state.answer = { data: null, error: null })],
  ])('logs %s, lets players in and counts in memory', async (_name, fail) => {
    fail();
    for (let i = 0; i < API_LIMITS.loginPair.limit; i += 1) {
      expect((await takeLoginSlot('a@example.com', '1.2.3.4')).wait).toBeNull();
    }
    expect((await takeLoginSlot('a@example.com', '1.2.3.4')).wait).toBeGreaterThan(0);
    expect((await takeLoginSlot('b@example.com', '1.2.3.4')).wait).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });

  it('gives the attempt back when the password was not checked', async () => {
    const slot = await takeLoginSlot('a@example.com', '1.2.3.4');
    state.calls = [];
    await settleLoginSlot(slot, new AuthError('down', 503));
    await settleLoginSlot(slot, new AuthError('rate', 429));
    expect(state.calls.map((call) => call.args)).toEqual([
      { p_id: 'slot-1', p_account: null },
      { p_id: 'slot-1', p_account: null },
    ]);
  });
});

describe('sign-in on the site', () => {
  it('keeps a wrong password counted', async () => {
    state.authError = wrong;
    expect((await signIn()).error).toBe('Nieprawidłowy email lub hasło.');
    expect(state.calls.map((call) => call.name)).toEqual(['take_login_slot']);
  });

  it('clears the account after the right one', async () => {
    await expect(signIn()).rejects.toThrow('redirect /hub');
    expect(state.calls.map((call) => call.name)).toEqual(['take_login_slot', 'release_login_slot']);
    expect(state.calls[1]!.args.p_account).toBe(state.calls[0]!.args.p_account);
  });

  it('refuses before the password is checked, with the same words for every address', async () => {
    state.answer = { data: { wait: 61 }, error: null };
    const known = await signIn();
    expect(known.error).toBe('Zbyt wiele prób logowania. Spróbuj ponownie za 2 min.');
    expect(await signIn('nikt@example.com')).toEqual(known);
    expect(state.signIns).toBe(0);
  });

  it('counts the address our proxy wrote', async () => {
    state.authError = wrong;
    await signIn();
    await takeLoginSlot('anna@example.com', '203.0.113.5');
    expect(state.calls[1]!.args.p_ip).toBe(state.calls[0]!.args.p_ip);
  });
});
