import { describe, expect, it, vi } from 'vitest';

import { ApiError, createApi } from './api';
import type { Session } from './types';

const NOW = 1_000_000;
const session = (n: number, expiresIn = 3600): Session => ({
  accessToken: `access-${n}`,
  refreshToken: `refresh-${n}`,
  expiresAt: NOW + expiresIn,
});
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const refused = () => json(401, { error: { code: 'unauthorized', message: 'Zaloguj się.' } });

type Call = { path: string; token: string | null; body: unknown };

function setup(stored: Session | null, answer: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const disk = { value: stored };
  const onSignedOut = vi.fn();
  const api = createApi({
    baseUrl: 'https://game.test',
    store: {
      load: async () => disk.value,
      save: async (next) => {
        disk.value = next;
      },
    },
    onSignedOut,
    now: () => NOW * 1000,
    fetch: (async (url: string, init: RequestInit) => {
      const call = {
        path: url.replace('https://game.test/api/v1', ''),
        token: new Headers(init.headers).get('authorization'),
        body: init.body ? JSON.parse(init.body as string) : null,
      };
      calls.push(call);
      return answer(call);
    }) as unknown as typeof fetch,
  });
  return { api, calls, disk, onSignedOut };
}

describe('api client', () => {
  it('sends nothing without a session', async () => {
    const { api, calls } = setup(null, () => json(200, { data: 1 }));
    expect(await api.restore()).toBe(false);
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401 });
    expect(calls).toEqual([]);
  });

  it('renews an ending session once for all waiting calls', async () => {
    const { api, calls, disk } = setup(session(1, 30), ({ path }) =>
      path === '/auth/refresh'
        ? json(200, { data: { session: session(2) } })
        : json(200, { data: path }),
    );
    await api.restore();
    expect(await Promise.all([api.get('/me'), api.get('/squad'), api.get('/table')])).toEqual([
      '/me',
      '/squad',
      '/table',
    ]);
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
    expect(calls.filter((c) => c.token === 'Bearer access-2')).toHaveLength(3);
    expect(disk.value).toEqual(session(2));
  });

  it('repeats a call after 401 with the new token, one time', async () => {
    const { api, calls } = setup(session(1), ({ path, token }) => {
      if (path === '/auth/refresh') return json(200, { data: { session: session(2) } });
      return token === 'Bearer access-1' ? refused() : json(200, { data: 'ok' });
    });
    await api.restore();
    expect(await api.post('/training', { focusId: 'tactics' })).toBe('ok');
    expect(calls.map((c) => c.path)).toEqual(['/training', '/auth/refresh', '/training']);
  });

  it('forgets the session when the server refuses to renew it', async () => {
    const { api, disk, onSignedOut } = setup(session(1), () => refused());
    await api.restore();
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401 });
    expect(disk.value).toBeNull();
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no connection', () => Promise.reject(new TypeError('network'))],
    ['a server failure', () => json(503, { error: { code: 'unavailable', message: 'Później.' } })],
    ['a page of a proxy', () => new Response('<html>', { status: 502 })],
  ])('keeps the session after %s', async (_name, answer) => {
    const { api, disk, onSignedOut } = setup(session(1, 0), answer);
    await api.restore();
    await expect(api.get('/me')).rejects.toBeInstanceOf(ApiError);
    expect(disk.value).toEqual(session(1, 0));
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  it('does not bring a session back when the player signs out during a renewal', async () => {
    let finish: (r: Response) => void = () => undefined;
    const { api, disk } = setup(session(1, 0), ({ path }) =>
      path === '/auth/refresh'
        ? new Promise<Response>((resolve) => (finish = resolve))
        : json(200, { data: {} }),
    );
    await api.restore();
    const waiting = api.get('/me');
    await api.signOut();
    finish(json(200, { data: { session: session(2) } }));
    await expect(waiting).rejects.toMatchObject({ status: 401 });
    expect(disk.value).toBeNull();
  });

  it('refuses work started for another account', async () => {
    const { api, calls } = setup(session(1), () => json(200, { data: { session: session(9) } }));
    await api.restore();
    const epoch = api.epoch();
    await api.signIn('drugi@example.com', 'haslo');
    await expect(api.post('/purchases/verify', {}, { epoch })).rejects.toMatchObject({
      status: 401,
    });
    expect(calls.map((c) => c.path)).toEqual(['/auth/login']);
  });

  it('does not repeat a play call when the connection breaks', async () => {
    const { api, calls } = setup(session(1), () => Promise.reject(new TypeError('network')));
    await api.restore();
    await expect(api.post('/matches/x/play')).rejects.toMatchObject({ code: 'offline' });
    expect(calls).toHaveLength(1);
  });
});
