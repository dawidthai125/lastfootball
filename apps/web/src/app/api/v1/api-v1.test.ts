import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The real routes and the real database client, over a small copy of the two servers behind. */

type Row = Record<string, unknown>;

const state = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  users: {} as Record<string, { id: string; email: string }>,
  authDown: false,
  writes: [] as string[],
  reports: [] as Row[],
}));

vi.mock('@/config/env', () => ({
  env: {
    isSupabaseConfigured: true,
    supabaseUrl: 'http://supabase.test',
    supabaseAnonKey: 'anon-key',
    supabaseServiceRoleKey: 'service-key',
  },
}));
vi.mock('next/headers', () => ({
  cookies: async () => {
    throw new Error('the api must not read cookies');
  },
  headers: async () => new Headers(),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));

import { DELETE as deleteAccount } from '@/app/api/v1/account/route';
import { POST as login } from '@/app/api/v1/auth/login/route';
import { POST as refresh } from '@/app/api/v1/auth/refresh/route';
import { GET as readClub } from '@/app/api/v1/club/route';
import { GET as me } from '@/app/api/v1/me/route';
import { GET as readMatch } from '@/app/api/v1/matches/[id]/route';
import { POST as playMatch } from '@/app/api/v1/matches/[id]/play/route';
import { GET as readMatches } from '@/app/api/v1/matches/route';
import { PUT as saveLineup } from '@/app/api/v1/squad/lineup/route';
import { GET as readSquad } from '@/app/api/v1/squad/route';
import { GET as readTable } from '@/app/api/v1/table/route';
import { GET as readTraining, POST as train } from '@/app/api/v1/training/route';
import { POST as act } from '@/app/api/v1/actions/[name]/route';
import { GET as readLook } from '@/app/api/v1/club/look/route';
import { POST as live, PUT as keepLive } from '@/app/api/v1/matches/[id]/live/route';
import { GET as readPanel } from '@/app/api/v1/panels/[name]/route';
import { GET as readTactics } from '@/app/api/v1/tactics/route';
import { GET as readHidden } from '@/app/api/v1/hidden-clubs/route';
import { DELETE as showAgain } from '@/app/api/v1/hidden-clubs/[id]/route';
import { POST as hide } from '@/app/api/v1/matches/[id]/hide/route';
import { POST as report } from '@/app/api/v1/matches/[id]/report/route';
import { ACTION_NAMES } from '@/lib/api/action-names';
import { ACTIONS } from '@/lib/api/actions';
import { PANELS } from '@/lib/api/panels';
import type { Panel, PanelAction } from '@/lib/api/panels/types';
import { apiLimiter, API_LIMITS } from '@/lib/api/rate-limit';
import { buildStarterPlayerInserts } from '@/lib/squad/build-player-inserts';

const ANNA = 'token-anna-000000000000';
const BOREK = 'token-borek-00000000000';
const ids = (digit: number) => `${String(digit).repeat(8)}-0000-4000-8000-000000000000`;
const ANNA_CLUB = ids(1);
const BOREK_CLUB = ids(2);
const ANNA_MATCH = ids(3);
const BOREK_MATCH = ids(4);

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

function matches(row: Row, column: string, filter: string): boolean {
  const [op, ...rest] = filter.split('.');
  const value = rest.join('.');
  if (op === 'eq') return String(row[column]) === value;
  if (op === 'is') return value === 'null' ? row[column] == null : String(row[column]) === value;
  if (op === 'in') return value.slice(1, -1).split(',').includes(String(row[column]));
  return true;
}

async function backend(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const bearer = request.headers.get('authorization')?.replace('Bearer ', '') ?? '';
  if (url.pathname.startsWith('/auth/v1')) {
    if (state.authDown) return reply({ message: 'down' }, 503);
    if (url.pathname === '/auth/v1/user') {
      const user = state.users[bearer];
      return user ? reply(user) : reply({ code: 403, msg: 'bad jwt' }, 403);
    }
    if (url.pathname === '/auth/v1/token') {
      const body = (await request.json()) as Record<string, string>;
      const good = body.password === 'dobre-haslo' || body.refresh_token === 'refresh-good';
      if (!good) {
        return reply(
          { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' },
          400,
        );
      }
      return reply({
        access_token: ANNA,
        refresh_token: 'refresh-next',
        token_type: 'bearer',
        expires_in: 3600,
        user: state.users[ANNA],
      });
    }
    return new Response(null, { status: 204 });
  }
  if (request.method === 'HEAD') {
    return new Response(null, { status: 200, headers: { 'content-range': '*/0' } });
  }
  if (request.method !== 'GET') {
    state.writes.push(`${request.method} ${url.pathname}`);
    if (url.pathname.endsWith('/club_reports')) {
      state.reports.push((await request.json()) as Row);
      return reply({ id: 'r-1' }, 201);
    }
    if (url.pathname.endsWith('/hidden_clubs')) {
      const rows = state.tables.hidden_clubs!;
      if (request.method === 'POST') rows.push((await request.json()) as Row);
      else {
        state.tables.hidden_clubs = rows.filter(
          (row) => ![...url.searchParams].every(([key, value]) => matches(row, key, value)),
        );
      }
      return new Response(null, { status: request.method === 'POST' ? 201 : 204 });
    }
    // The shared count does not answer here, so the one in memory is tested.
    if (url.pathname.endsWith('/rpc/take_login_slot')) return reply({ code: 'PGRST202' }, 404);
    if (url.pathname.endsWith('/rpc/list_rival_clubs')) {
      return reply([{ id: BOREK_CLUB, name: 'Borek FC', short_name: 'BOR' }]);
    }
    if (url.pathname.endsWith('/fixtures') && request.method === 'POST') {
      return reply({ id: ids(7) }, 201);
    }
    if (url.pathname.endsWith('/rpc/apply_match_development')) return reply({ ok: true });
    return new Response(null, { status: 204 });
  }
  const rows = (state.tables[url.pathname.split('/').at(-1)!] ?? []).filter((row) =>
    [...url.searchParams].every(
      ([key, value]) =>
        ['select', 'order', 'limit', 'offset', 'or'].includes(key) || matches(row, key, value),
    ),
  );
  if (request.headers.get('accept')?.includes('vnd.pgrst.object')) {
    return rows.length === 1
      ? reply(rows[0])
      : reply({ code: 'PGRST116', details: `The result contains ${rows.length} rows` }, 406);
  }
  return reply(rows);
}

const club = (id: string, owner: string, name: string): Row => ({
  id,
  owner_id: owner,
  name,
  short_name: name.slice(0, 3).toUpperCase(),
  primary_color: '#1F5C38',
  secondary_color: '#C4A35A',
  crest_template_id: 'DEFAULT',
  created_at: '2026-12-01T10:00:00Z',
  first_match_completed_at: '2026-12-01T11:00:00Z',
  cash_balance: 500_000,
  last_training_on: null,
  season_number: 1,
  season_phase: 'offseason',
  league_tier: null,
});

const fixture = (id: string, clubId: string): Row => ({
  id,
  club_id: clubId,
  matchday: 1,
  competition: 'league',
  opponent_club_id: 'ai-1',
  is_home: true,
  status: 'upcoming',
  home_score: null,
  away_score: null,
  played_at: null,
  created_at: '2026-12-01T10:00:00Z',
});

const squad = (clubId: string, digit: string): Row[] =>
  (buildStarterPlayerInserts(clubId) as unknown as Row[]).map((row, index) => ({
    version: 1,
    ...row,
    // Same shape as in the database: short texts, not UUIDs.
    id: `s-${digit.repeat(8)}-${index}`,
    departed_at: null,
  }));

type Handler = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
) => Promise<Response>;

async function call(
  handler: Handler,
  options: {
    token?: string;
    body?: unknown;
    method?: string;
    id?: string;
    name?: string;
    query?: string;
    headers?: Record<string, string>;
  } = {},
) {
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST');
  const response = await handler(
    new Request(`http://app.test/api/v1/x${options.query ?? ''}`, {
      method,
      headers: {
        'x-forwarded-for': '203.0.113.5',
        ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
        ...options.headers,
      },
      ...(options.body === undefined
        ? {}
        : {
            body: typeof options.body === 'string' ? options.body : JSON.stringify(options.body),
          }),
    }),
    {
      params: Promise.resolve<Record<string, string>>({
        ...(options.id ? { id: options.id } : {}),
        ...(options.name ? { name: options.name } : {}),
      }),
    },
  );
  return {
    status: response.status,
    headers: response.headers,
    body: (await response.json()) as {
      data?: Record<string, unknown>;
      error?: { code: string; message: string };
    },
  };
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(backend));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  apiLimiter.clear();
  state.authDown = false;
  state.writes = [];
  state.reports = [];
  state.users = {
    [ANNA]: { id: 'u-anna', email: 'anna@example.com' },
    [BOREK]: { id: 'u-borek', email: 'borek@example.com' },
  };
  state.tables = {
    clubs: [club(ANNA_CLUB, 'u-anna', 'Anna FC'), club(BOREK_CLUB, 'u-borek', 'Borek FC')],
    fixtures: [fixture(ANNA_MATCH, ANNA_CLUB), fixture(BOREK_MATCH, BOREK_CLUB)],
    players: [...squad(ANNA_CLUB, 'a'), ...squad(BOREK_CLUB, 'b')],
    hidden_clubs: [],
  };
});

const PRIVATE: [string, Handler, unknown?, string?][] = [
  ['GET me', me],
  ['GET club', readClub],
  ['GET squad', readSquad],
  ['PUT lineup', saveLineup, { starterIds: [] }, 'PUT'],
  ['GET matches', readMatches],
  ['GET match', readMatch],
  ['POST play', playMatch, {}],
  ['GET table', readTable],
  ['GET training', readTraining],
  ['POST training', train, { focusId: 'tactics', intensityId: 'light' }],
  ['GET hidden clubs', readHidden],
  ['DELETE hidden club', showAgain, undefined, 'DELETE'],
  ['POST hide', hide, {}],
  ['POST report', report, { reason: 'name' }],
  ['POST live', live, {}],
  ['PUT live', keepLive, { tick: 0, log: [] }, 'PUT'],
  ['GET panel', readPanel],
  ['POST action', act, {}],
  ['GET tactics', readTactics],
  ['GET look', readLook],
  ['DELETE account', deleteAccount, { password: 'x', confirm: 'USUŃ' }, 'DELETE'],
];

describe('api/v1 sign-in', () => {
  it('gives a session for the right password and nothing but that', async () => {
    const good = await call(login, {
      body: { email: 'anna@example.com', password: 'dobre-haslo' },
    });
    expect(good.status).toBe(200);
    expect(good.body.data).toEqual({
      session: {
        accessToken: ANNA,
        refreshToken: 'refresh-next',
        expiresAt: expect.any(Number),
      },
    });
    expect(good.headers.get('cache-control')).toBe('no-store');
    expect(good.headers.get('set-cookie')).toBeNull();
  });

  it('answers the same for a wrong password, and stops guessing', async () => {
    const guess = () => call(login, { body: { email: 'anna@example.com', password: 'zle' } });
    const first = await guess();
    expect(first.status).toBe(401);
    expect(first.body.error?.message).toBe('Nieprawidłowy email lub hasło.');
    for (let i = 1; i < API_LIMITS.loginPair.limit; i += 1) await guess();
    const refused = await guess();
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('does not let an invented x-real-ip or forwarded entry reset the limit', async () => {
    let last = 0;
    for (let i = 0; i <= API_LIMITS.loginPair.limit; i += 1) {
      const answer = await call(login, {
        body: { email: 'anna@example.com', password: 'zle' },
        headers: { 'x-real-ip': `10.0.0.${i}`, 'x-forwarded-for': `10.0.1.${i}, 203.0.113.5` },
      });
      last = answer.status;
    }
    expect(last).toBe(429);
  });

  it('refreshes a session, refuses an old one and keeps it when the server is down', async () => {
    const body = { refreshToken: 'refresh-good' };
    expect((await call(refresh, { body })).status).toBe(200);
    expect((await call(refresh, { body: { refreshToken: 'refresh-used' } })).status).toBe(401);
    state.authDown = true;
    expect((await call(refresh, { body: { refreshToken: 'refresh-used' } })).status).toBe(503);
  });

  it('refuses broken, oversized and unexpected bodies', async () => {
    expect((await call(login, { body: '{' })).status).toBe(400);
    expect((await call(login, { body: { email: 'a@b.pl', password: 'x', admin: true } })).status) //
      .toBe(400);
    expect((await call(login, { body: 'x'.repeat(20_000) })).status).toBe(413);
  });
});

describe('api/v1 permissions', () => {
  it.each(PRIVATE)('%s needs a token', async (_name, handler, body, method) => {
    const none = await call(handler, { body, method, id: ANNA_MATCH });
    expect([none.status, none.body.error?.code]).toEqual([401, 'unauthorized']);
    const cookie = await call(handler, {
      body,
      method,
      id: ANNA_MATCH,
      headers: { cookie: `sb-api-auth-token=${ANNA}` },
    });
    expect(cookie.status).toBe(401);
    const forged = await call(handler, {
      body,
      method,
      id: ANNA_MATCH,
      token: 'token-forged-0000000000',
    });
    expect(forged.status).toBe(401);
    expect(state.writes).toEqual([]);
  });

  it('gives each player only the own club, also at the same time', async () => {
    const answers = await Promise.all(
      [ANNA, BOREK, ANNA, BOREK].map((token) => call(readClub, { token })),
    );
    expect(answers.map((a) => (a.body.data?.club as Row).id)).toEqual([
      ANNA_CLUB,
      BOREK_CLUB,
      ANNA_CLUB,
      BOREK_CLUB,
    ]);
  });

  it('lists only own players and own matches', async () => {
    const own = await call(readSquad, { token: ANNA });
    const players = own.body.data?.players as { id: string }[];
    expect(players.length).toBeGreaterThanOrEqual(11);
    expect(players.every((p) => p.id.startsWith('s-aaaaaaaa'))).toBe(true);
    const list = await call(readMatches, { token: ANNA });
    expect((list.body.data?.matches as Row[]).map((m) => m.id)).toEqual([ANNA_MATCH]);
  });

  it('hides a match of another club and never plays it', async () => {
    expect((await call(readMatch, { token: ANNA, id: ANNA_MATCH })).status).toBe(200);
    expect((await call(readMatch, { token: ANNA, id: BOREK_MATCH })).status).toBe(404);
    const play = await call(playMatch, { token: ANNA, id: BOREK_MATCH, body: {} });
    expect(play.status).toBe(404);
    const odd = await call(readMatch, { token: ANNA, id: 'x,club_id.neq.1' });
    expect(odd.status).toBe(404);
    expect(state.writes).toEqual([]);
  });

  it('saves a line-up of own players', async () => {
    const own = await call(readSquad, { token: ANNA });
    const starters = (own.body.data?.players as { id: string; starter: boolean }[])
      .filter((p) => p.starter)
      .map((p) => p.id);
    expect(starters).toHaveLength(11);
    const answer = await call(saveLineup, {
      token: ANNA,
      method: 'PUT',
      body: { starterIds: starters },
    });
    expect(answer.status).toBe(200);
    expect(state.writes).toEqual(['POST /rest/v1/rpc/save_starting_xi']);
  });

  it('refuses a line-up with players of another club', async () => {
    const mine = state.tables.players!.filter((p) => p.club_id === ANNA_CLUB).slice(0, 10);
    const foreign = state.tables.players!.find((p) => p.club_id === BOREK_CLUB)!;
    const answer = await call(saveLineup, {
      token: ANNA,
      method: 'PUT',
      body: { starterIds: [...mine, foreign].map((p) => p.id) },
    });
    expect(answer.status).toBe(422);
    expect(answer.body.error?.message).toBe('Wybrani zawodnicy nie należą do Twojej kadry.');
    expect(state.writes).toEqual([]);
  });

  it('does not accept a club id from the caller', async () => {
    const answer = await call(train, {
      token: ANNA,
      body: { focusId: 'tactics', intensityId: 'light', clubId: BOREK_CLUB },
    });
    expect(answer.status).toBe(400);
  });

  it('deletes nothing with an unknown confirmation of Apple or Google', async () => {
    const answer = await call(deleteAccount, {
      method: 'DELETE',
      token: ANNA,
      body: { code: 'c'.repeat(43), verifier: 'v'.repeat(43), confirm: 'USUŃ' },
    });
    expect(answer.status).toBe(422);
    expect(state.writes.some((write) => write.includes('delete_manager_club'))).toBe(false);
  });

  it('deletes nothing without the typed word or with a wrong password', async () => {
    const word = await call(deleteAccount, {
      token: ANNA,
      method: 'DELETE',
      body: { password: 'dobre-haslo', confirm: 'tak' },
    });
    expect(word.status).toBe(422);
    const password = await call(deleteAccount, {
      token: ANNA,
      method: 'DELETE',
      body: { password: 'zle', confirm: 'USUŃ' },
    });
    expect(password.body.error?.message).toBe('Nieprawidłowe hasło.');
    expect(state.writes).toEqual([]);
  });

  it('does not sign the player out when the sign-in server is down', async () => {
    state.authDown = true;
    expect((await call(me, { token: ANNA })).status).toBe(503);
  });

  it('limits one account without touching another', async () => {
    for (let i = 0; i < API_LIMITS.write.limit; i += 1) {
      await call(train, { token: ANNA, body: {} });
    }
    expect((await call(train, { token: ANNA, body: {} })).status).toBe(429);
    expect((await call(train, { token: BOREK, body: {} })).status).toBe(400);
  });
});

describe('api/v1 clubs of other players', () => {
  const RIVAL_MATCH = ids(5);
  beforeEach(() => {
    state.tables.fixtures!.push({
      ...fixture(RIVAL_MATCH, ANNA_CLUB),
      competition: 'challenge',
      opponent_club_id: BOREK_CLUB,
      is_home: false,
      status: 'played',
      home_score: 1,
      away_score: 2,
      match_note: 'Borek FC grał ostro.',
    });
    state.tables.rival_challenges = [
      {
        fixture_id: RIVAL_MATCH,
        challenger_club_id: ANNA_CLUB,
        rival_name: 'Borek FC',
        rival_short: 'BOR',
      },
    ];
  });
  const opponentOf = async () => {
    const one = await call(readMatch, { token: ANNA, id: RIVAL_MATCH });
    return { text: JSON.stringify(one.body), rival: (one.body.data!.match as Row).opponent as Row };
  };

  it('marks only clubs of players, so only they can be reported or hidden', async () => {
    const list = (await call(readMatches, { token: ANNA })).body.data!.matches as Row[];
    const rivals = list.map((m) => [m.id, (m.opponent as Row).playerClubId]);
    expect(rivals).toEqual([
      [ANNA_MATCH, null],
      [RIVAL_MATCH, BOREK_CLUB],
    ]);
    const computer = { token: ANNA, id: ANNA_MATCH };
    expect((await call(hide, { ...computer, body: {} })).status).toBe(404);
    expect((await call(report, { ...computer, body: { reason: 'name' } })).status).toBe(404);
    expect(state.writes).toEqual([]);
  });

  it('hides the name everywhere for this account, and shows it again', async () => {
    expect((await opponentOf()).rival.name).toBe('Borek FC');
    expect((await call(hide, { token: ANNA, id: RIVAL_MATCH, body: {} })).status).toBe(200);
    expect(state.tables.hidden_clubs).toEqual([
      { user_id: 'u-anna', club_id: BOREK_CLUB, club_name: 'Borek FC' },
    ]);
    const hidden = await opponentOf();
    expect(hidden.rival).toMatchObject({ name: 'Ukryty klub', hidden: true });
    // Stadium and note carry the name too.
    expect(hidden.text).not.toContain('Borek');
    expect(JSON.stringify((await call(readMatches, { token: ANNA })).body)).not.toContain('Borek');

    expect((await call(readHidden, { token: ANNA })).body.data?.clubs).toEqual([
      { id: BOREK_CLUB, name: 'Borek FC' },
    ]);
    expect((await call(readHidden, { token: BOREK })).body.data?.clubs).toEqual([]);

    const undo = { method: 'DELETE', id: BOREK_CLUB };
    await call(showAgain, { ...undo, token: BOREK });
    expect((await opponentOf()).rival.hidden).toBe(true);
    await call(showAgain, { ...undo, token: ANNA });
    expect((await opponentOf()).rival).toMatchObject({ name: 'Borek FC', hidden: false });
  });

  it('sends a report the same way as the site', async () => {
    const answer = await call(report, {
      token: ANNA,
      id: RIVAL_MATCH,
      body: { reason: 'name', details: 'Obraźliwa nazwa' },
    });
    expect(answer.body.data).toEqual({ message: 'Dziękujemy. Sprawdzimy to.' });
    expect(state.reports).toEqual([
      {
        reporter_club_id: ANNA_CLUB,
        reported_club_id: BOREK_CLUB,
        reason: 'name',
        details: 'Obraźliwa nazwa',
      },
    ]);
  });

  it('refuses the match of another club and an invented reason', async () => {
    const foreign = { token: BOREK, id: RIVAL_MATCH };
    expect((await call(hide, { ...foreign, body: {} })).status).toBe(404);
    expect((await call(report, { ...foreign, body: { reason: 'name' } })).status).toBe(404);
    const odd = await call(report, { token: ANNA, id: RIVAL_MATCH, body: { reason: 'x' } });
    expect(odd.status).toBe(400);
    expect(state.writes).toEqual([]);
  });
});

describe('api/v1 steps', () => {
  it('sends a new account to the club form, then to the first match', async () => {
    state.tables.clubs = [];
    expect((await call(me, { token: ANNA })).body.data?.step).toBe('create_club');
    expect((await call(readSquad, { token: ANNA })).body.error?.code).toBe('no_club');
    state.tables.clubs = [
      { ...club(ANNA_CLUB, 'u-anna', 'Anna FC'), first_match_completed_at: null },
    ];
    expect((await call(me, { token: ANNA })).body.data?.step).toBe('first_match');
    expect((await call(readTable, { token: ANNA })).body.error?.code).toBe('first_match');
    expect((await call(readSquad, { token: ANNA })).status).toBe(200);
  });

  it('answers a repeated play with the stored score instead of a second match', async () => {
    Object.assign(state.tables.fixtures![0]!, { status: 'played', home_score: 2, away_score: 1 });
    const again = await call(playMatch, { token: ANNA, id: ANNA_MATCH, body: {} });
    expect(again.body.data).toEqual({ score: { home: 2, away: 1 }, isHome: true });
    expect(state.writes).toEqual([]);
  });

  it.each(['INJURED', 'SUSPENDED'])(
    'blocks a match with a starter who is %s, and opens it without one',
    async (status) => {
      const starter = state.tables.players!.find(
        (row) => row.club_id === ANNA_CLUB && row.starter,
      )!;
      const read = async () => (await call(readMatch, { token: ANNA, id: ANNA_MATCH })).body.data;
      expect((await read())?.block).toBeNull();

      starter.status = status;
      const block = (await read())?.block;
      expect(block).toContain('kontuzji lub zawieszenia');
      expect((await call(readSquad, { token: ANNA })).body.data?.lineupProblem).toBe(block);
      const play = await call(playMatch, { token: ANNA, id: ANNA_MATCH, body: {} });
      expect(play.status).toBe(409);
      expect(play.body.error).toEqual({ code: 'conflict', message: block });
      expect(state.writes).toEqual([]);

      expect((await read())?.lineupFix).toBe(true);
      const fix = await call(act, { token: ANNA, name: 'lineup', body: { mode: 'repair' } });
      expect([fix.status, fix.body.data?.message]).toEqual([200, 'Skład zapisany.']);
      expect(state.writes).toEqual(['POST /rest/v1/rpc/save_starting_xi']);
    },
  );

  it('plays the first match on the server and tells its score', async () => {
    state.tables.clubs!.find((row) => row.id === ANNA_CLUB)!.first_match_completed_at = null;
    const first = await call(playMatch, { token: ANNA, id: 'first', body: {} });
    expect(first.status).toBe(200);
    expect(first.body.data).toEqual({
      score: { home: expect.any(Number), away: expect.any(Number) },
      isHome: true,
    });
    expect(state.writes).toContain('PATCH /rest/v1/clubs');
  });

  it('shows the table of the own league with one own row', async () => {
    const table = await call(readTable, { token: ANNA });
    const rows = table.body.data?.rows as { isMine: boolean; name: string }[];
    expect(rows.filter((row) => row.isMine).map((row) => row.name)).toEqual(['Anna FC']);
  });
});

describe('api/v1 second match of the day', () => {
  const CHALLENGE = ids(7);
  const list = async () =>
    (await call(readMatches, { token: ANNA })).body.data as unknown as {
      matches: { id: string }[];
      nextMatchId: string | null;
      nextMatchBlock: string | null;
    };
  beforeEach(() => {
    state.tables.clubs![0]!.season_phase = 'in_season';
    state.tables.fixtures!.push({
      ...fixture(CHALLENGE, ANNA_CLUB),
      matchday: 201,
      competition: 'challenge',
      opponent_club_id: BOREK_CLUB,
    });
  });

  it('puts an open challenge on top, and the league match stays the next one', async () => {
    const data = await list();
    expect(data.matches[0]!.id).toBe(CHALLENGE);
    expect(data.matches.filter((m) => m.id === CHALLENGE)).toHaveLength(1);
    expect(data.nextMatchId).toBe(ANNA_MATCH);
  });

  it('offers the challenge when the league is done for today', async () => {
    const played = { status: 'played', home_score: 1, away_score: 0 };
    state.tables.fixtures!.push({
      ...fixture(ids(8), ANNA_CLUB),
      ...played,
      matchday: 2,
      played_at: new Date().toISOString(),
    });
    expect(await list()).toMatchObject({ nextMatchId: CHALLENGE, nextMatchBlock: null });
    state.tables.fixtures!.push({
      ...fixture(ids(9), ANNA_CLUB),
      ...played,
      matchday: 202,
      competition: 'challenge',
      opponent_club_id: BOREK_CLUB,
      played_at: new Date().toISOString(),
    });
    const done = await list();
    expect(done.nextMatchId).toBe(ANNA_MATCH);
    expect(done.nextMatchBlock).toMatch(/od jutra/);
  });
});

describe('api/v1 panels and actions', () => {
  const panel = async (name: string, query = '') =>
    (await call(readPanel, { token: ANNA, name, query })).body.data as unknown as Panel;
  const actionsOf = (data: Panel): PanelAction[] =>
    data.sections.flatMap((s) => [
      ...(s.actions ?? []),
      ...(s.items ?? []).flatMap((i) => i.actions ?? []),
    ]);

  it.each([...PANELS.keys()])('%s can be drawn and asks only for known things', async (name) => {
    for (const phase of ['in_season', 'offseason']) {
      state.tables.clubs![0]!.season_phase = phase;
      const answer = await call(readPanel, {
        token: ANNA,
        name,
        query: name === 'player' ? '?id=s-aaaaaaaa-3' : '',
      });
      if (answer.status === 409) {
        expect(answer.body.error?.message).toMatch(/\.$/);
        continue;
      }
      expect([name, answer.status]).toEqual([name, 200]);
      const data = answer.body.data as unknown as Panel;
      expect(data.sections.length).toBeGreaterThan(0);
      for (const action of actionsOf(data)) {
        const fields = {
          ...action.fields,
          ...(action.ask ? { [action.ask.field]: action.ask.initial } : {}),
        };
        const parsed = ACTIONS[action.name].fields.safeParse(fields);
        expect([action.name, parsed.success]).toEqual([action.name, true]);
      }
      expect(JSON.stringify(data)).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  it('shows an own player and not one of another club', async () => {
    expect((await panel('player', '?id=s-aaaaaaaa-3')).title).toBeTruthy();
    const other = await call(readPanel, {
      token: ANNA,
      name: 'player',
      query: '?id=s-bbbbbbbb-3',
    });
    expect(other.status).toBe(409);
  });

  it('hides the name of a hidden club on the market', async () => {
    state.tables.hidden_clubs = [{ user_id: 'u-anna', club_id: BOREK_CLUB, club_name: 'Borek FC' }];
    expect(JSON.stringify(await panel('transfers'))).not.toContain('Borek FC');
  });

  it('knows every action by name and refuses other names and fields', async () => {
    expect(Object.keys(ACTIONS).sort()).toEqual([...ACTION_NAMES].sort());
    for (const name of ['toString', 'deleteAccount', '']) {
      expect((await call(act, { token: ANNA, name, body: {} })).status).toBe(404);
    }
    for (const [name, body] of [
      ['captain', { playerId: 's-aaaaaaaa-1', clubId: BOREK_CLUB }],
      ['captain', {}],
      ['build', { part: 'bank', level: '0' }],
      ['bid', { playerId: 'x', amount: '-5' }],
      ['sell-player', { playerId: 'x', ask: '1e9' }],
    ] as const) {
      expect([name, (await call(act, { token: ANNA, name, body })).status]).toEqual([name, 400]);
    }
    expect(state.writes).toEqual([]);
  });

  it('challenges a club of another player, and no other club', async () => {
    const send = (rivalId: string) =>
      call(act, { token: ANNA, name: 'challenge', body: { rivalId } });
    expect((await send(ANNA_CLUB)).status).toBe(422);
    expect((await send(ids(9))).status).toBe(422);
    expect(state.writes.filter((w) => /fixtures|rival_challenges/.test(w))).toEqual([]);
    const done = await send(BOREK_CLUB);
    expect([done.status, done.body.data?.message]).toEqual([
      200,
      'Wyzwanie gotowe. Mecz czeka na górze zakładki Mecze.',
    ]);
    expect(state.writes.filter((w) => /fixtures|rival_challenges/.test(w))).toEqual([
      'POST /rest/v1/fixtures',
      'POST /rest/v1/rival_challenges',
    ]);
  });

  it('does not touch a player of another club', async () => {
    for (const name of ['captain', 'set-piece', 'contract', 'list-player', 'loan-player']) {
      const extra =
        name === 'contract'
          ? { offer: '90000' }
          : name === 'list-player'
            ? { intent: 'list' }
            : name === 'loan-player'
              ? { intent: 'loan' }
              : {};
      const answer = await call(act, {
        token: ANNA,
        name,
        body: { playerId: 's-bbbbbbbb-9', ...extra },
      });
      expect([name, answer.status]).toEqual([name, 422]);
    }
    expect(state.writes.filter((w) => w.includes('/players'))).toEqual([]);
  });

  it('gives every formation with eleven places', async () => {
    state.tables.club_tactics = [];
    const answer = await call(readTactics, { token: ANNA });
    expect(answer.status).toBe(200);
    const data = answer.body.data as {
      formations: { code: string; slots: { playerId: string }[] }[];
      slots: number;
    };
    expect(data.slots).toBe(2);
    for (const f of data.formations) {
      expect(new Set(f.slots.map((s) => s.playerId)).size).toBe(11);
    }
  });

  it('locks the looks of the packs and refuses to save them', async () => {
    const look = (await call(readLook, { token: ANNA })).body.data as unknown as {
      crests: { id: string; locked: boolean }[];
      kits: { id: string; locked: boolean }[];
    };
    expect(look.crests.some((c) => c.locked)).toBe(true);
    const crest = look.crests.find((c) => c.locked)!.id;
    const answer = await call(act, {
      token: ANNA,
      name: 'look',
      body: { colors: 'current', crest, kit: 'plain' },
    });
    expect(answer.status).toBe(422);
    expect(state.writes).toEqual([]);
  });
});

describe('api/v1 live match', () => {
  type Timeline = {
    side: 'home' | 'away';
    log: { t: number; c: string }[];
    endTick: number;
    frames: number[][];
    players: { id: string; side: string; bench: boolean; role: string }[];
    score: { home: number; away: number };
  };
  const first = () => {
    state.tables.clubs![0]!.first_match_completed_at = null;
    return (body: unknown = {}) => call(live, { token: ANNA, id: 'first', body });
  };

  it('gives the whole first match and the same score again', async () => {
    const open = first();
    const one = (await open()).body.data as unknown as Timeline;
    const two = (await open()).body.data as unknown as Timeline;
    expect(one.frames.length).toBeGreaterThan(100);
    expect(one.frames.every((f) => f.length % 3 === 1)).toBe(true);
    expect(two.score).toEqual(one.score);
  });

  it('takes a substitution, keeps it in the log and refuses a wrong one', async () => {
    const open = first();
    const start = (await open()).body.data as unknown as Timeline;
    const mine = start.players.filter((p) => p.side === start.side);
    const off = mine.find((p) => !p.bench && p.role !== 'GK')!;
    const on = mine.find((p) => p.bench && p.role !== 'GK')!;
    const order = { c: 'sub', o: off.id, i: on.id };
    const done = await open({ tick: 400, log: [], order });
    expect(done.status).toBe(200);
    const next = done.body.data as unknown as Timeline;
    expect(next.log).toHaveLength(1);
    const wrong = await open({ tick: 400, log: [], order: { ...order, i: 's-bbbbbbbb-1' } });
    expect(wrong.status).toBe(422);
    // What the manager saw is what gets saved.
    const saved = await call(playMatch, { token: ANNA, id: 'first', body: { log: next.log } });
    expect(saved.body.data).toMatchObject({ score: next.score });
  });

  it('does not open the match of another club', async () => {
    const answer = await call(live, { token: ANNA, id: BOREK_MATCH, body: {} });
    expect(answer.status).toBe(404);
  });
});
