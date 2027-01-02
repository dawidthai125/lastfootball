import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/env', () => ({ env: { appUrl: 'https://gra.test' } }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      exchangeCodeForSession: async () => ({ data: { user: { id: 'u' } }, error: null }),
    },
  }),
}));
vi.mock('@/lib/auth/session', () => ({
  getPostAuthPath: async () => '/hub',
  sanitizeNextPath: (next: string | null, fallback: string) => next ?? fallback,
}));

import { GET as callback } from '@/app/(auth)/auth/callback/route';
import { GET as invitation } from '@/app/(auth)/zaproszenie/[code]/route';

/** What the server sees in the container. */
const INNER = 'https://0.0.0.0:3000';

describe('redirects behind the proxy', () => {
  it('an invitation leads to the sign-up of the public site and is remembered', async () => {
    const answer = await invitation(new NextRequest(`${INNER}/zaproszenie/abcDEF123456`), {
      params: Promise.resolve({ code: 'abcDEF123456' }),
    });
    expect(answer.headers.get('location')).toBe('https://gra.test/register');
    expect(answer.headers.get('set-cookie')).toContain('lf_invite=abcDEF123456');
  });

  it.each([
    ['', '/login?error=auth_callback'],
    ['?code=x', '/hub'],
    ['?code=x&next=/reset-password', '/reset-password'],
    ['?code=x&next=/auth/email-confirmed', '/auth/email-confirmed'],
  ])('a link from an e-mail (%s) leads to %s', async (query, path) => {
    const answer = await callback(new Request(`${INNER}/auth/callback${query}`));
    expect(answer.headers.get('location')).toBe(`https://gra.test${path}`);
  });
});
