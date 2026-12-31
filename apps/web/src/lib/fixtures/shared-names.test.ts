import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ admin: true, sessionTables: [] as string[] }));

const CLUB = '11111111-1111-4111-8111-111111111111';
const RIVAL = '22222222-2222-4222-8222-222222222222';

const FIXTURE = {
  id: '33333333-3333-4333-8333-333333333333',
  club_id: CLUB,
  matchday: 301,
  competition: 'human',
  opponent_club_id: RIVAL,
  is_home: true,
  status: 'upcoming',
  home_score: null,
  away_score: null,
  played_at: null,
  created_at: '2026-12-01T00:00:00Z',
  match_note: null,
};

function client(rows: (table: string) => unknown[]) {
  return {
    from: (table: string) => {
      const result = { data: rows(table), error: null };
      const chain: Record<string, unknown> = {
        then: (done: (value: unknown) => unknown) => done(result),
      };
      for (const step of ['select', 'eq', 'or', 'in', 'order']) chain[step] = () => chain;
      chain.maybeSingle = async () => ({ data: result.data[0] ?? null, error: null });
      return chain;
    },
  };
}

vi.mock('@/config/env', () => ({ env: { isSupabaseConfigured: true } }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () =>
    client((table) => {
      state.sessionTables.push(table);
      return table === 'fixtures' ? [FIXTURE] : [];
    }),
}));
vi.mock('@/lib/supabase/admin', () => ({
  tryAdminClient: () =>
    state.admin
      ? client((table) =>
          table === 'human_broadcasts'
            ? [
                {
                  season: humanSeasonFromFixture(FIXTURE.matchday),
                  matchday: humanRoundFromFixture(FIXTURE.matchday),
                  home_id: CLUB,
                  away_id: RIVAL,
                  home_name: 'Nasz',
                  away_name: 'Wspólny Rywal',
                  home_short: 'NAS',
                  away_short: 'WSP',
                  seed: '77',
                },
              ]
            : [],
        )
      : null,
}));

import { listClubFixtures } from '@/lib/fixtures/get-fixture';
import { humanRoundFromFixture, humanSeasonFromFixture } from '@/lib/league/human-league';

describe('names of a shared match', () => {
  beforeEach(() => {
    state.admin = true;
    state.sessionTables = [];
  });

  it('come from the server, never through the session of the player', async () => {
    const [fixture] = await listClubFixtures(CLUB);
    expect(fixture?.opponent.name).toBe('Wspólny Rywal');
    expect(fixture?.sharedSeed).toBe(77);
    expect(state.sessionTables).not.toContain('human_broadcasts');
  });

  it('leave the fixture as it is without the server key', async () => {
    state.admin = false;
    const [fixture] = await listClubFixtures(CLUB);
    expect(fixture?.id).toBe(FIXTURE.id);
    expect(fixture?.sharedSeed).toBeUndefined();
  });
});
